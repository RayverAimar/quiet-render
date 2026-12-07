import { describe, expect, test } from "vitest";
import { contrastRatio, parseHex, relativeLuminance } from "../src/color";

describe("WCAG luminance and contrast", () => {
  test.each([
    ["#000000", 0],
    ["#ffffff", 1],
    ["#808080", 0.2159],
    ["#ff0000", 0.2126],
    ["#00ff00", 0.7152],
    ["#0000ff", 0.0722],
  ])("luminance of %s is %f", (hex, expected) => {
    expect(relativeLuminance(parseHex(hex))).toBeCloseTo(expected, 4);
  });

  test.each([
    ["#000000", "#ffffff", 21],
    ["#767676", "#ffffff", 4.54],
    ["#777777", "#ffffff", 4.48],
    ["#999999", "#ffffff", 2.85],
    ["#0000ff", "#ffffff", 8.59],
    ["#ff0000", "#ffffff", 4],
    ["#ffffff", "#ffffff", 1],
  ])("%s on %s is %f:1", (a, b, expected) => {
    expect(contrastRatio(parseHex(a), parseHex(b))).toBeCloseTo(expected, 2);
    expect(contrastRatio(parseHex(b), parseHex(a))).toBeCloseTo(expected, 2);
  });

  test("parses short and long hex, rejects the rest", () => {
    expect(parseHex("#abc")).toEqual({ r: 0xaa, g: 0xbb, b: 0xcc });
    expect(parseHex("1D3A8A")).toEqual({ r: 0x1d, g: 0x3a, b: 0x8a });
    expect(() => parseHex("#12345")).toThrow(RangeError);
  });
});
