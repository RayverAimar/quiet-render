import { THRESHOLDS } from "@quiet-render/check";
import {
  DataTooLongError,
  type EncodeOptions,
  type ErrorCorrectionLevel,
  encodeText,
  MAX_VERSION,
  type QrCode,
} from "@quiet-render/encoder";
import {
  type Design,
  encodeOptionsFor,
  type Logo,
  MAX_LOGO_RATIO,
  type Purpose,
  quietLogoRatio,
} from "@quiet-render/render";

const GROWTH = 0.05;
// Less than this is not worth a denser code.
const MIN_GAIN = 0.03;
const LEVELS: readonly ErrorCorrectionLevel[] = ["H", "Q", "M", "L"];
/** Past this many versions the code turns dense and small on paper for a little more logo. */
export const MAX_GROWTH_VERSIONS = 5;
/** Below this a new logo reads as a speck, so the code grows to give it room. */
export const SUGGESTED_LOGO_RATIO = 0.15;

function tryEncode(payload: string, options: EncodeOptions): QrCode | undefined {
  try {
    return encodeText(payload, options);
  } catch (error) {
    if (error instanceof DataTooLongError) return undefined;
    throw error;
  }
}

/** The largest size from `start` down that stays below the level where the scan check warns. */
function comfortableBelow(qr: QrCode, logo: Logo, start: number): number {
  return quietLogoRatio(qr, { ...logo, sizeRatio: start }, THRESHOLDS.logoWarning);
}

interface Growth {
  readonly design: Design;
  readonly version: number;
  readonly sizeRatio: number;
}

/** The fewest extra versions that fit the logo at `target`, else its largest size above `from`. */
function grow(
  design: Design,
  logo: Logo,
  payload: string,
  version: number,
  from: number,
  target: number,
): Growth | undefined {
  let best: Growth | undefined;
  const last = Math.min(MAX_VERSION, version + MAX_GROWTH_VERSIONS);
  for (let next = version + 1; next <= last; next++) {
    for (const ecl of LEVELS) {
      const qr = tryEncode(payload, {
        ecl,
        minVersion: next,
        maxVersion: next,
        boostEcl: false,
        mask: 0,
      });
      if (!qr) continue;
      const sizeRatio = comfortableBelow(qr, logo, target);
      if (sizeRatio > (best?.sizeRatio ?? from)) {
        // "auto" already means H with a logo, and stays automatic if the logo goes.
        const kept = design.ecl === "auto" && ecl === "H" ? "auto" : ecl;
        best = {
          design: { ...design, ecl: kept, minVersion: next, logo: { ...logo, sizeRatio } },
          version: next,
          sizeRatio,
        };
      }
    }
    if (best && best.sizeRatio >= target) break;
  }
  return best && best.sizeRatio >= from + MIN_GAIN ? best : undefined;
}

export type Room =
  | {
      readonly kind: "grown";
      readonly design: Design;
      readonly from: number;
      readonly to: number;
      readonly sizeRatio: number;
    }
  | { readonly kind: "no-content" | "at-max" | "no-gain" };

/** Grows the symbol so the logo fits 5 points larger below the warning, or says why it can't. */
export function makeRoom(design: Design, payload: string, purpose: Purpose): Room {
  const { logo } = design;
  if (!logo || payload === "") return { kind: "no-content" };
  const qr = tryEncode(payload, encodeOptionsFor(design, purpose));
  if (!qr) return { kind: "no-gain" };
  const now = Math.max(logo.sizeRatio, comfortableBelow(qr, logo, MAX_LOGO_RATIO));
  if (now >= MAX_LOGO_RATIO - 0.005) return { kind: "at-max" };
  const target = Math.min(MAX_LOGO_RATIO, Math.round((now + GROWTH) * 100) / 100);
  const grown = grow(design, logo, payload, qr.version, now, target);
  return grown
    ? {
        kind: "grown",
        design: grown.design,
        from: qr.version,
        to: grown.version,
        sizeRatio: grown.sizeRatio,
      }
    : { kind: "no-gain" };
}

/** A new logo sized below the warning; without content, or room, the scan check judges the size. */
export function fitLogo(design: Design, payload: string, purpose: Purpose): Design {
  const { logo } = design;
  if (!logo || payload === "") return design;
  const qr = tryEncode(payload, encodeOptionsFor(design, purpose));
  if (!qr) return design;
  const sizeRatio = comfortableBelow(qr, logo, logo.sizeRatio);
  if (sizeRatio === 0) return design;
  return sizeRatio === logo.sizeRatio ? design : { ...design, logo: { ...logo, sizeRatio } };
}

export interface PlacedLogo {
  readonly design: Design;
  /** The version the code grew to, when it had to. */
  readonly grownTo?: number;
}

/** A first logo as large as fits; when that is a speck, the code grows if that lands it bigger. */
export function placeLogo(design: Design, payload: string, purpose: Purpose): PlacedLogo {
  const fitted = fitLogo(design, payload, purpose);
  const size = fitted.logo?.sizeRatio ?? 0;
  if (!design.logo || payload === "" || size >= SUGGESTED_LOGO_RATIO) return { design: fitted };
  const qr = tryEncode(payload, encodeOptionsFor(fitted, purpose));
  if (!qr) return { design: fitted };
  const grown = grow(fitted, design.logo, payload, qr.version, size, design.logo.sizeRatio);
  return grown ? { design: grown.design, grownTo: grown.version } : { design: fitted };
}
