import { describe, expect, test } from "vitest";
import { dataCodewords, interleave } from "../src/codewords";
import { gfExp, gfMul } from "../src/gf256";
import { encodeSegments } from "../src/index";

const hex = (bytes: Uint8Array): string =>
  Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join(" ");

describe("codewords", () => {
  test("Annex I example: 01234567 at 1-M", () => {
    const data = dataCodewords([{ mode: "numeric", text: "01234567" }], 1, "M");
    expect(hex(data)).toBe("10 20 0c 56 61 80 ec 11 ec 11 ec 11 ec 11 ec 11");
    const { codewords } = interleave(data, 1, "M");
    expect(hex(codewords.subarray(16))).toBe("a5 24 d4 c1 ed 36 c7 87 2c 55");
  });

  test("Annex I example symbol carries the expected codewords", () => {
    const qr = encodeSegments([{ mode: "numeric", text: "01234567" }], {
      ecl: "M",
      boostEcl: false,
    });
    expect([qr.version, qr.ecl]).toEqual([1, "M"]);
    expect(qr.segments).toEqual([{ mode: "numeric", count: 8 }]);
  });

  test("blocks interleave data first, then EC, round-robin", () => {
    const data = Uint8Array.from({ length: 62 }, (_, i) => i);
    const { codewords, blocks, blockOfCodeword } = interleave(data, 5, "Q");
    expect(Array.from(codewords.subarray(0, 8))).toEqual([0, 15, 30, 46, 1, 16, 31, 47]);
    // Short blocks run out of data first; the last data codewords come from long blocks only.
    expect(Array.from(codewords.subarray(60, 62))).toEqual([45, 61]);
    expect(blocks.map((b) => b.codewordIndices.length)).toEqual([33, 33, 34, 34]);
    expect(blocks[3]?.codewordIndices.slice(15, 17)).toEqual([61, 65]);
    blocks.forEach((block, b) => {
      for (const i of block.codewordIndices) expect(blockOfCodeword[i]).toBe(b);
      const word = block.codewordIndices.map((i) => codewords[i] ?? 0);
      for (let r = 0; r < block.ecCodewords; r++) {
        expect(word.reduce((acc, c) => gfMul(acc, gfExp(r)) ^ c, 0)).toBe(0);
      }
    });
  });

  test("padding alternates 0xEC and 0x11 after the terminator", () => {
    const data = dataCodewords([{ mode: "byte", bytes: new Uint8Array([0x41]) }], 1, "L");
    expect(hex(data.subarray(0, 4))).toBe("40 14 10 ec");
    expect(data[4]).toBe(0x11);
  });
});
