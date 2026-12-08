import { describe, expect, test } from "vitest";
import { encodeText, fitsLargest, getVersionCapacity, largestByteCapacity } from "../src/index";

describe("fitsLargest", () => {
  test("a text of exactly the byte capacity fits, one byte more does not", () => {
    const max = largestByteCapacity({ ecl: "M" });
    expect(max).toBe(getVersionCapacity(40, "M", "byte"));
    expect(fitsLargest("a".repeat(max), { ecl: "M" })).toBe(true);
    expect(fitsLargest("a".repeat(max + 1), { ecl: "M" })).toBe(false);
  });

  test("the ECI designator is counted only when it is asked for", () => {
    const plain = largestByteCapacity({ ecl: "H" });
    expect(largestByteCapacity({ ecl: "H", eci: true })).toBe(plain - 2);
    const text = `ñ${"a".repeat(plain - 2)}`;
    expect(fitsLargest(text, { ecl: "H" })).toBe(true);
    expect(fitsLargest(text, { ecl: "H", eci: true })).toBe(false);
  });

  test("digits beyond the byte capacity still fit when the encoder packs them", () => {
    const digits = "1".repeat(largestByteCapacity({ ecl: "L" }) + 100);
    expect(fitsLargest(digits, { ecl: "L" })).toBe(true);
    expect(encodeText(digits, { ecl: "L" }).version).toBeLessThanOrEqual(40);
  });

  test("judges version 40 whatever version cap the options carry", () => {
    expect(fitsLargest("1".repeat(3000), { ecl: "L", maxVersion: 2 })).toBe(true);
  });
});
