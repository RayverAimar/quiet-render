import fc from "fast-check";
import { describe, expect, test } from "vitest";
import {
  DataTooLongError,
  encodeBytes,
  encodeSegments,
  encodeText,
  getVersionCapacity,
} from "../src/index";
import { optimalSegments, textUnits } from "../src/optimize";
import { countBits, type DataMode, totalBits } from "../src/segments";
import { mixedText, SEED } from "./arbitraries";

const utf8 = new TextEncoder();

/** Cheapest assignment of a mode to each character, where runs of one mode form a segment. */
function bruteForceBits(text: string, version: number): number {
  const chars = [...text];
  const modes: DataMode[] = ["numeric", "alphanumeric", "byte"];
  const allowed = (mode: DataMode, c: string): boolean =>
    mode === "byte" || (mode === "numeric" ? /^[0-9]$/.test(c) : /^[0-9A-Z $%*+\-./:]$/.test(c));
  let best = Number.POSITIVE_INFINITY;
  const walk = (i: number, picked: DataMode[]): void => {
    if (i === chars.length) {
      let bits = 0;
      let start = 0;
      for (let j = 1; j <= picked.length; j++) {
        if (j < picked.length && picked[j] === picked[start]) continue;
        const mode = picked[start] as DataMode;
        const run = chars.slice(start, j).join("");
        const n = mode === "byte" ? utf8.encode(run).length : run.length;
        const data =
          mode === "numeric"
            ? 10 * Math.floor(n / 3) + (n % 3 === 0 ? 0 : n % 3 === 1 ? 4 : 7)
            : mode === "alphanumeric"
              ? 11 * Math.floor(n / 2) + 6 * (n % 2)
              : 8 * n;
        bits += 4 + countBits(mode, version) + data;
        start = j;
      }
      best = Math.min(best, bits);
      return;
    }
    for (const mode of modes) {
      if (allowed(mode, chars[i] ?? "")) walk(i + 1, [...picked, mode]);
    }
  };
  walk(0, []);
  return chars.length === 0 ? 0 : best;
}

describe("segment optimization", () => {
  test("is exactly optimal against brute force on short strings", () => {
    const short = fc.string({
      unit: fc.constantFrom("0", "7", "A", "Z", " ", "a", "ñ", ":"),
      maxLength: 9,
    });
    fc.assert(
      fc.property(short, fc.constantFrom(1, 10, 27), (text, version) => {
        expect(totalBits(optimalSegments(textUnits(text), version), version)).toBe(
          bruteForceBits(text, version),
        );
      }),
      { seed: SEED, numRuns: 600 },
    );
  });

  test("never needs more bits than a single byte segment", () => {
    fc.assert(
      fc.property(mixedText, fc.integer({ min: 1, max: 40 }), (text, version) => {
        const bytes = utf8.encode(text);
        const single = bytes.length === 0 ? 0 : 4 + countBits("byte", version) + 8 * bytes.length;
        expect(totalBits(optimalSegments(textUnits(text), version), version)).toBeLessThanOrEqual(
          single,
        );
      }),
      { seed: SEED, numRuns: 1000 },
    );
  });

  test("switches modes where it pays", () => {
    const qr = encodeText("https://example.com/p/12345678901234567890");
    expect(qr.segments).toEqual([
      { mode: "byte", count: 22 },
      { mode: "numeric", count: 20 },
    ]);
    expect(encodeText("HELLO WORLD").segments).toEqual([{ mode: "alphanumeric", count: 11 }]);
    expect(encodeText("ñ").segments).toEqual([{ mode: "byte", count: 2 }]);
  });

  test("ECI 26 is prepended only for non-ASCII text when asked", () => {
    expect(encodeText("año", { eci: true }).segments[0]).toEqual({ mode: "eci", count: 26 });
    expect(encodeText("ano", { eci: true }).segments[0]?.mode).not.toBe("eci");
    expect(encodeText("año").segments[0]?.mode).toBe("byte");
  });
});

describe("encode options", () => {
  test("fills a version to capacity and rejects one character more", () => {
    for (const [version, level] of [
      [1, "H"],
      [10, "M"],
      [40, "L"],
    ] as const) {
      const n = getVersionCapacity(version, level, "numeric");
      const options = { ecl: level, minVersion: version, maxVersion: version, boostEcl: false };
      expect(encodeText("7".repeat(n), options).version).toBe(version);
      expect(() => encodeText("7".repeat(n + 1), options)).toThrow(DataTooLongError);
    }
  });

  test("boosts the level only while the version stays the same", () => {
    const qr = encodeText("HELLO", { ecl: "L" });
    expect([qr.version, qr.ecl]).toEqual([1, "H"]);
    expect(encodeText("HELLO", { ecl: "L", boostEcl: false }).ecl).toBe("L");
  });

  test("honours the version range and a forced mask", () => {
    const qr = encodeText("x", { minVersion: 5, mask: 3 });
    expect([qr.version, qr.mask]).toEqual([5, 3]);
    expect(() => encodeText("x", { minVersion: 0 })).toThrow(RangeError);
    expect(() => encodeText("x", { minVersion: 5, maxVersion: 4 })).toThrow(RangeError);
    expect(() => encodeText("x", { mask: 8 as never })).toThrow(RangeError);
  });

  test("rejects payloads no symbol can hold", () => {
    expect(() => encodeBytes(new Uint8Array(2954), { ecl: "L" })).toThrow(DataTooLongError);
  });

  test("validates explicit segments", () => {
    expect(() => encodeSegments([{ mode: "numeric", text: "12a" }])).toThrow(RangeError);
    expect(() => encodeSegments([{ mode: "alphanumeric", text: "abc" }])).toThrow(RangeError);
    expect(() => encodeSegments([{ mode: "eci", assignment: 1_000_000 }])).toThrow(RangeError);
    const qr = encodeSegments([
      { mode: "eci", assignment: 20000 },
      { mode: "byte", bytes: new Uint8Array([0xa4]) },
    ]);
    expect(qr.segments).toEqual([
      { mode: "eci", count: 20000 },
      { mode: "byte", count: 1 },
    ]);
  });
});
