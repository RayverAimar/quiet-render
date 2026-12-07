import { THRESHOLDS } from "@quiet-render/check";
import { DataTooLongError, encodeText, type QrCode } from "@quiet-render/encoder";
import {
  type Design,
  encodeOptionsFor,
  MAX_LOGO_RATIO,
  MIN_LOGO_RATIO,
  makeRoomForLogo,
  maxLogoRatio,
  type Purpose,
} from "@quiet-render/render";

import { logoUsage } from "../../../engine/facts";

const GROWTH = 0.05;

export interface GrownLogo {
  readonly design: Design;
  /** The symbol version that makes the room. */
  readonly version: number;
  readonly sizeRatio: number;
}

/** The next logo size above what fits today: 5 points more, up to the schema's limit. */
export function nextLogoRatio(maxRatio: number): number | undefined {
  const target = Math.round((Math.max(maxRatio, MIN_LOGO_RATIO) + GROWTH) * 100) / 100;
  return maxRatio >= MAX_LOGO_RATIO ? undefined : Math.min(MAX_LOGO_RATIO, target);
}

/**
 * Grows the symbol (a higher version, the strongest level that fits) until a logo larger than
 * today's limit is within the error correction budget. `undefined` when no symbol has the room.
 */
export function makeRoom(design: Design, payload: string, maxRatio: number): GrownLogo | undefined {
  const sizeRatio = nextLogoRatio(maxRatio);
  if (!design.logo || payload === "" || sizeRatio === undefined) return undefined;
  const room = makeRoomForLogo({ content: payload, ratio: sizeRatio, design });
  if (!room) return undefined;
  return {
    design: {
      ...design,
      ecl: room.qr.ecl,
      minVersion: room.qr.version,
      logo: { ...design.logo, sizeRatio },
    },
    version: room.qr.version,
    sizeRatio,
  };
}

const COMFORT_STEP = 0.005;
/** Below this a new logo reads as a speck, so the code grows to give it room. */
export const SUGGESTED_LOGO_RATIO = 0.15;

/**
 * The design with a new logo sized to sit comfortably inside the budget of the code it lands on,
 * below the level where the scan check starts to warn. Without content, or when not even the
 * smallest logo fits, the size is left for the scan check to judge.
 */
export function fitLogo(design: Design, payload: string, purpose: Purpose): Design {
  const { logo } = design;
  if (!logo || payload === "") return design;
  let qr: QrCode;
  try {
    qr = encodeText(payload, encodeOptionsFor(design, purpose));
  } catch (error) {
    if (error instanceof DataTooLongError) return design;
    throw error;
  }
  const limit = maxLogoRatio(qr, logo);
  if (limit < MIN_LOGO_RATIO) return design;
  let sizeRatio = Math.min(logo.sizeRatio, limit);
  while (
    sizeRatio - COMFORT_STEP >= MIN_LOGO_RATIO &&
    logoUsage(qr, { ...logo, sizeRatio }) >= THRESHOLDS.logoWarning
  ) {
    sizeRatio = Math.round((sizeRatio - COMFORT_STEP) * 1000) / 1000;
  }
  return sizeRatio === logo.sizeRatio ? design : { ...design, logo: { ...logo, sizeRatio } };
}

export interface PlacedLogo {
  readonly design: Design;
  /** The version the code grew to, when it had to. */
  readonly grownTo?: number;
}

/**
 * A first logo, as large as the budget comfortably allows. When that is a speck, the code grows
 * (as "make room" does) if that lets the logo land bigger.
 */
export function placeLogo(design: Design, payload: string, purpose: Purpose): PlacedLogo {
  const fitted = fitLogo(design, payload, purpose);
  const size = fitted.logo?.sizeRatio ?? 0;
  if (!design.logo || payload === "" || size >= SUGGESTED_LOGO_RATIO) return { design: fitted };
  const room = makeRoomForLogo({ content: payload, ratio: design.logo.sizeRatio, design });
  if (!room) return { design: fitted };
  const grown = { ...design, ecl: room.qr.ecl, minVersion: room.qr.version };
  const roomy = fitLogo(grown, payload, purpose);
  return (roomy.logo?.sizeRatio ?? 0) > size
    ? { design: roomy, grownTo: room.qr.version }
    : { design: fitted };
}
