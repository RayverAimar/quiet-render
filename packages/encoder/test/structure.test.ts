import fc from "fast-check";
import { describe, expect, test } from "vitest";
import { reedSolomonRemainder } from "../src/gf256";
import { encodeBytes, encodeText, ModuleKind, type QrCode } from "../src/index";
import { maskApplies } from "../src/masks";
import { remainderBits, totalCodewords } from "../src/tables";
import { ecl, mask, mixedText, SEED } from "./arbitraries";

/** Reads the codewords back out of the symbol using only codewordOf and the public fields. */
function readCodewords(qr: QrCode): Uint8Array {
  const codewords = new Uint8Array(qr.blockOfCodeword.length);
  const seen = new Uint8Array(codewords.length);
  // Placement order inside a codeword is the zigzag order, so walk the symbol the same way.
  for (let right = qr.size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    const upward = ((right + 1) & 2) === 0;
    for (let step = 0; step < qr.size; step++) {
      const y = upward ? qr.size - 1 - step : step;
      for (const x of [right, right - 1]) {
        const i = y * qr.size + x;
        const c = qr.codewordOf[i] ?? -1;
        if (c < 0) continue;
        const bit = (qr.modules[i] ?? 0) ^ (maskApplies(qr.mask, y, x) ? 1 : 0);
        codewords[c] = ((codewords[c] ?? 0) << 1) | bit;
        seen[c] = (seen[c] ?? 0) + 1;
      }
    }
  }
  expect(seen.every((n) => n === 8)).toBe(true);
  return codewords;
}

function checkStructure(qr: QrCode): void {
  const cells = qr.size * qr.size;
  expect(qr.size).toBe(17 + 4 * qr.version);
  expect(qr.modules).toHaveLength(cells);
  expect(qr.kinds).toHaveLength(cells);
  expect(qr.codewordOf).toHaveLength(cells);

  const total = totalCodewords(qr.version);
  const perCodeword = new Uint8Array(total);
  let remainder = 0;
  for (let i = 0; i < cells; i++) {
    const c = qr.codewordOf[i] ?? -1;
    if (qr.kinds[i] !== ModuleKind.Data) expect(c).toBe(-1);
    else if (c === -1) remainder++;
    else perCodeword[c] = (perCodeword[c] ?? 0) + 1;
  }
  expect(perCodeword.every((n) => n === 8)).toBe(true);
  expect(remainder).toBe(remainderBits(qr.version));

  expect(qr.blockOfCodeword).toHaveLength(total);
  const owned = new Uint8Array(total);
  const codewords = readCodewords(qr);
  qr.blocks.forEach((block, b) => {
    expect(block.codewordIndices).toHaveLength(block.dataCodewords + block.ecCodewords);
    for (const i of block.codewordIndices) {
      owned[i] = (owned[i] ?? 0) + 1;
      expect(qr.blockOfCodeword[i]).toBe(b);
    }
    const word = Uint8Array.from(block.codewordIndices, (i) => codewords[i] ?? 0);
    const data = word.subarray(0, block.dataCodewords);
    expect(reedSolomonRemainder(data, block.ecCodewords)).toEqual(
      word.subarray(block.dataCodewords),
    );
  });
  expect(owned.every((n) => n === 1)).toBe(true);
}

function kindAt(qr: QrCode, x: number, y: number): number {
  return qr.kinds[y * qr.size + x] ?? -1;
}

describe("symbol structure", { timeout: 30_000 }, () => {
  test("codewordOf, blocks and kinds agree with the codewords actually placed", () => {
    fc.assert(
      fc.property(mixedText, ecl, mask, fc.integer({ min: 1, max: 40 }), (text, level, m, v) => {
        checkStructure(encodeText(text, { ecl: level, mask: m, minVersion: v }));
      }),
      { seed: SEED, numRuns: 200 },
    );
  });

  test("function pattern kinds sit where the standard puts them", () => {
    for (const version of [1, 2, 6, 7, 21, 40]) {
      const qr = encodeBytes(new Uint8Array([1, 2, 3]), { minVersion: version });
      const last = qr.size - 1;
      expect(kindAt(qr, 0, 0)).toBe(ModuleKind.Finder);
      expect(kindAt(qr, 7, 0)).toBe(ModuleKind.Separator);
      expect(kindAt(qr, last - 7, 0)).toBe(ModuleKind.Separator);
      expect(kindAt(qr, 0, last - 7)).toBe(ModuleKind.Separator);
      expect(kindAt(qr, 8, 0)).toBe(ModuleKind.Format);
      expect(kindAt(qr, 10, 6)).toBe(ModuleKind.Timing);
      expect(kindAt(qr, 8, qr.size - 8)).toBe(ModuleKind.DarkModule);
      expect(qr.modules[(qr.size - 8) * qr.size + 8]).toBe(1);
      expect(kindAt(qr, last - 10, 0)).toBe(version >= 7 ? ModuleKind.Version : ModuleKind.Data);
      if (version >= 2) expect(kindAt(qr, last - 6, last - 6)).toBe(ModuleKind.Alignment);
      for (let i = 8; i < qr.size - 8; i++) {
        expect(qr.modules[6 * qr.size + i]).toBe(i % 2 === 0 ? 1 : 0);
      }
    }
  });

  test("kinds depend only on the version", () => {
    const a = encodeText("A", { minVersion: 9, ecl: "L", mask: 1 });
    const b = encodeText("ñandú 123", { minVersion: 9, ecl: "H", mask: 6 });
    expect(a.kinds).toEqual(b.kinds);
  });
});
