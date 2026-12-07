import {
  DataTooLongError,
  type EncodeOptions,
  type ErrorCorrectionLevel,
  encodeBytes,
  encodeText,
  MAX_VERSION,
  type QrCode,
} from "@quiet-render/encoder";
import { type Design, LOGO_DEFAULTS, MAX_LOGO_RATIO, MIN_LOGO_RATIO } from "../design/schema";
import { assertSafety, DEFAULT_SAFETY, type LogoBudget, logoBudget } from "./logo-budget";

const LEVELS: readonly ErrorCorrectionLevel[] = ["H", "Q", "M", "L"];

export interface LogoRoomRequest {
  readonly content: string | Uint8Array;
  readonly ratio: number;
  /** Supplies the logo shape and padding, `minVersion` and `mask`. */
  readonly design: Design;
  readonly safety?: number;
}

export interface LogoRoom {
  readonly encodeOptions: EncodeOptions;
  readonly qr: QrCode;
  readonly budget: LogoBudget;
}

function encodeContent(content: string | Uint8Array, options: EncodeOptions): QrCode {
  return typeof content === "string" ? encodeText(content, options) : encodeBytes(content, options);
}

function tryEncode(content: string | Uint8Array, options: EncodeOptions): QrCode | undefined {
  try {
    return encodeContent(content, options);
  } catch (error) {
    if (error instanceof DataTooLongError) return undefined;
    throw error;
  }
}

/**
 * The smallest symbol whose logo budget allows `ratio`, preferring the strongest level at each
 * version. The codeword layout, and so the budget, does not depend on the mask, so the search
 * fixes it.
 */
export function makeRoomForLogo(request: LogoRoomRequest): LogoRoom | undefined {
  const { content, design, ratio } = request;
  const safety = request.safety ?? DEFAULT_SAFETY;
  if (!(ratio >= MIN_LOGO_RATIO && ratio <= MAX_LOGO_RATIO)) {
    throw new RangeError(`ratio must be between ${MIN_LOGO_RATIO} and ${MAX_LOGO_RATIO}`);
  }
  assertSafety(safety);
  const logo = {
    sizeRatio: ratio,
    padding: design.logo?.padding ?? LOGO_DEFAULTS.padding,
    shape: design.logo?.shape ?? LOGO_DEFAULTS.shape,
  };
  const firstVersion = new Map<ErrorCorrectionLevel, number>();
  for (const ecl of LEVELS) {
    const qr = tryEncode(content, {
      ecl,
      minVersion: design.minVersion,
      boostEcl: false,
      mask: 0,
    });
    if (qr) firstVersion.set(ecl, qr.version);
  }
  const start = Math.min(...firstVersion.values());
  for (let version = start; version <= MAX_VERSION; version++) {
    for (const ecl of LEVELS) {
      const first = firstVersion.get(ecl);
      if (first === undefined || first > version) continue;
      const probe = tryEncode(content, {
        ecl,
        minVersion: version,
        maxVersion: version,
        boostEcl: false,
        mask: 0,
      });
      if (!probe) continue;
      const budget = logoBudget(probe, logo, safety);
      if (!budget.ok) continue;
      const encodeOptions: EncodeOptions = {
        ecl,
        minVersion: version,
        mask: design.mask,
        boostEcl: false,
      };
      const qr = design.mask === probe.mask ? probe : encodeContent(content, encodeOptions);
      return { encodeOptions, qr, budget };
    }
  }
  return undefined;
}
