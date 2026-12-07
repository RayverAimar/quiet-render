import fc from "fast-check";
import type { ErrorCorrectionLevel, MaskPattern } from "../src/types";

export const SEED = 20261202;

const pieces = fc.oneof(
  fc.stringMatching(/^[0-9]{1,40}$/),
  fc.stringMatching(/^[0-9A-Z $%*+\-./:]{1,30}$/),
  fc.stringMatching(/^[a-z0-9.?=&/_-]{1,20}$/),
  fc.constantFrom("ñ", "á", "¿", "€", "日本", "🚀", "👩‍💻", "Ω"),
  fc.string({ unit: "grapheme", maxLength: 6 }),
);

/** Text that mixes digit runs, alphanumeric runs, lowercase ASCII and non-ASCII characters. */
export const mixedText = fc.array(pieces, { maxLength: 12 }).map((parts) => parts.join(""));

/** Long enough to land in the larger version groups, where count fields widen. */
export const longMixedText = fc
  .array(pieces, { minLength: 40, maxLength: 160 })
  .map((parts) => parts.join(""));

export const ecl = fc.constantFrom<ErrorCorrectionLevel[]>("L", "M", "Q", "H");

export const mask = fc.constantFrom<(MaskPattern | "auto")[]>("auto", 0, 1, 2, 3, 4, 5, 6, 7);
