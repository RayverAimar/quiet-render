import { describe, expect, test } from "vitest";
import { getVersionCapacity } from "../src/index";
import { template } from "../src/matrix";
import {
  alignmentPositions,
  blockLayout,
  dataCodewordCount,
  dataModuleCount,
  remainderBits,
  totalCodewords,
} from "../src/tables";
import { ModuleKind } from "../src/types";

const versions = Array.from({ length: 40 }, (_, i) => i + 1);

describe("version tables", () => {
  test("remainder bits match Table 1", () => {
    const expected = [
      0, 7, 7, 7, 7, 7, 0, 0, 0, 0, 0, 0, 0, 3, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4, 3, 3, 3, 3,
      3, 3, 3, 0, 0, 0, 0, 0, 0,
    ];
    expect(versions.map(remainderBits)).toEqual(expected);
  });

  test("codeword totals match Table 1 at known points", () => {
    expect([1, 2, 7, 10, 14, 27, 40].map(totalCodewords)).toEqual([
      26, 44, 196, 346, 581, 1828, 3706,
    ]);
  });

  test("data module count equals the data region of the drawn template", () => {
    for (const v of versions) {
      const data = template(v).kinds.filter((k) => k === ModuleKind.Data).length;
      expect(data).toBe(dataModuleCount(v));
    }
  });

  test("data codewords match Table 7 at known points", () => {
    const levels = ["L", "M", "Q", "H"] as const;
    expect(levels.map((l) => dataCodewordCount(1, l))).toEqual([19, 16, 13, 9]);
    expect(levels.map((l) => dataCodewordCount(10, l))).toEqual([274, 216, 154, 122]);
    expect(levels.map((l) => dataCodewordCount(40, l))).toEqual([2956, 2334, 1666, 1276]);
  });

  test("block structure matches Table 9 examples", () => {
    expect(blockLayout(5, "Q")).toEqual({
      ecCodewordsPerBlock: 18,
      dataCodewords: [15, 15, 16, 16],
    });
    expect(blockLayout(1, "M")).toEqual({ ecCodewordsPerBlock: 10, dataCodewords: [16] });
    const v40h = blockLayout(40, "H");
    expect(v40h.ecCodewordsPerBlock).toBe(30);
    expect(v40h.dataCodewords.filter((n) => n === 15)).toHaveLength(20);
    expect(v40h.dataCodewords.filter((n) => n === 16)).toHaveLength(61);
  });

  test("every level's blocks fill the symbol exactly", () => {
    for (const v of versions) {
      for (const level of ["L", "M", "Q", "H"] as const) {
        const { ecCodewordsPerBlock, dataCodewords } = blockLayout(v, level);
        const used = dataCodewords.reduce((s, n) => s + n + ecCodewordsPerBlock, 0);
        expect(used).toBe(totalCodewords(v));
        expect(Math.max(...dataCodewords) - Math.min(...dataCodewords)).toBeLessThanOrEqual(1);
      }
    }
  });

  test("alignment centres are evenly spaced from the far edge back to column 6", () => {
    for (const v of versions.slice(1)) {
      const positions = alignmentPositions(v);
      const size = 17 + 4 * v;
      expect(positions).toHaveLength(Math.floor(v / 7) + 2);
      expect(positions[0]).toBe(6);
      expect(positions.at(-1)).toBe(size - 7);
      const gaps = positions.slice(2).map((p, i) => p - (positions[i + 1] ?? 0));
      for (const gap of gaps) expect(gap % 2).toBe(0);
      expect(new Set(gaps).size).toBeLessThanOrEqual(1);
    }
  });

  test("single-mode capacities match Table 7", () => {
    const cap = (v: number, l: "L" | "M" | "Q" | "H") =>
      (["numeric", "alphanumeric", "byte"] as const).map((m) => getVersionCapacity(v, l, m));
    expect(cap(1, "L")).toEqual([41, 25, 17]);
    expect(cap(1, "H")).toEqual([17, 10, 7]);
    expect(cap(40, "L")).toEqual([7089, 4296, 2953]);
    expect(cap(40, "H")).toEqual([3057, 1852, 1273]);
  });
});
