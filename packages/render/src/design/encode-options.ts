import {
  DataTooLongError,
  type EncodeOptions,
  type ErrorCorrectionLevel,
  encodeText,
  type QrCode,
} from "@quiet-render/encoder";
import type { Design } from "./schema";

export type Purpose = "screen" | "print";

/** Encoder options for a design. "auto" picks H with a logo, otherwise Q for print and M for screen. */
export function encodeOptionsFor(design: Design, purpose: Purpose = "screen"): EncodeOptions {
  if (design.ecl !== "auto") {
    return { ecl: design.ecl, minVersion: design.minVersion, mask: design.mask, boostEcl: false };
  }
  const ecl: ErrorCorrectionLevel = design.logo ? "H" : purpose === "print" ? "Q" : "M";
  return { ecl, minVersion: design.minVersion, mask: design.mask, boostEcl: true };
}

/** The lowest level "auto" may fall back to when the content is too long; a logo needs its margin, so it never falls back. */
export function fallbackEcl(design: Design): ErrorCorrectionLevel | undefined {
  return design.ecl === "auto" && !design.logo ? "L" : undefined;
}

/** Encodes for a design, letting "auto" drop to its fallback level before giving up as too long. */
export function encodeForDesign(text: string, design: Design, purpose: Purpose = "screen"): QrCode {
  const options = encodeOptionsFor(design, purpose);
  try {
    return encodeText(text, options);
  } catch (error) {
    const ecl = fallbackEcl(design);
    if (!(error instanceof DataTooLongError) || ecl === undefined) throw error;
    return encodeText(text, { ...options, ecl });
  }
}
