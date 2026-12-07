import { describe, expect, test } from "vitest";
import { formatBits, versionBits } from "../src/bch";
import type { ErrorCorrectionLevel, MaskPattern } from "../src/types";

// ISO/IEC 18004 Annex C, Table C.1: masked format information per level and mask 0..7.
const FORMAT: Record<ErrorCorrectionLevel, number[]> = {
  L: [0x77c4, 0x72f3, 0x7daa, 0x789d, 0x662f, 0x6318, 0x6c41, 0x6976],
  M: [0x5412, 0x5125, 0x5e7c, 0x5b4b, 0x45f9, 0x40ce, 0x4f97, 0x4aa0],
  Q: [0x355f, 0x3068, 0x3f31, 0x3a06, 0x24b4, 0x2183, 0x2eda, 0x2bed],
  H: [0x1689, 0x13be, 0x1ce7, 0x19d0, 0x0762, 0x0255, 0x0d0c, 0x083b],
};

// ISO/IEC 18004 Annex D, Table D.1, versions 7..40.
const VERSION = [
  0x07c94, 0x085bc, 0x09a99, 0x0a4d3, 0x0bbf6, 0x0c762, 0x0d847, 0x0e60d, 0x0f928, 0x10b78, 0x1145d,
  0x12a17, 0x13532, 0x149a6, 0x15683, 0x168c9, 0x177ec, 0x18ec4, 0x191e1, 0x1afab, 0x1b08e, 0x1cc1a,
  0x1d33f, 0x1ed75, 0x1f250, 0x209d5, 0x216f0, 0x228ba, 0x2379f, 0x24b0b, 0x2542e, 0x26a64, 0x27541,
  0x28c69,
];

const popcount = (n: number): number => n.toString(2).replaceAll("0", "").length;

describe("BCH codes", () => {
  test("format information matches Annex C", () => {
    for (const ecl of ["L", "M", "Q", "H"] as const) {
      FORMAT[ecl].forEach((expected, mask) => {
        expect(formatBits(ecl, mask as MaskPattern)).toBe(expected);
      });
    }
  });

  test("format codewords are at least 7 bits apart", () => {
    const all = Object.values(FORMAT).flat();
    for (const a of all)
      for (const b of all) if (a !== b) expect(popcount(a ^ b)).toBeGreaterThanOrEqual(7);
  });

  test("version information matches Annex D", () => {
    VERSION.forEach((expected, i) => {
      expect(versionBits(i + 7)).toBe(expected);
    });
  });
});
