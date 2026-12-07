import { describe, expect, test } from "vitest";
import {
  generatorPolynomial,
  gfDiv,
  gfExp,
  gfInverse,
  gfLog,
  gfMul,
  reedSolomonRemainder,
} from "../src/gf256";

function slowMul(a: number, b: number): number {
  let product = 0;
  for (let i = 0; i < 8; i++) if ((b >>> i) & 1) product ^= a << i;
  for (let bit = 15; bit >= 8; bit--) if ((product >>> bit) & 1) product ^= 0x11d << (bit - 8);
  return product;
}

function evaluate(poly: Uint8Array, x: number): number {
  return poly.reduce((acc, c) => gfMul(acc, x) ^ c, 0);
}

describe("GF(256)", () => {
  test("multiplication matches carry-less multiplication mod 0x11D for every pair", () => {
    for (let a = 0; a < 256; a++) {
      for (let b = 0; b < 256; b++) {
        if (gfMul(a, b) !== slowMul(a, b)) expect.fail(`${a} * ${b}`);
      }
    }
  });

  test("division inverts multiplication for every pair", () => {
    for (let a = 0; a < 256; a++) {
      for (let b = 1; b < 256; b++) {
        if (gfDiv(gfMul(a, b), b) !== a) expect.fail(`${a} * ${b} / ${b}`);
      }
    }
    expect(() => gfDiv(1, 0)).toThrow(RangeError);
  });

  test("every non-zero element has a unique inverse", () => {
    const seen = new Set<number>();
    for (let a = 1; a < 256; a++) {
      const inverse = gfInverse(a);
      expect(gfMul(a, inverse)).toBe(1);
      seen.add(inverse);
    }
    expect(seen.size).toBe(255);
  });

  test("alpha generates the whole multiplicative group", () => {
    const powers = new Set(Array.from({ length: 255 }, (_, i) => gfExp(i)));
    expect(powers.size).toBe(255);
    expect(gfExp(255)).toBe(1);
    for (let a = 1; a < 256; a++) expect(gfExp(gfLog(a))).toBe(a);
  });
});

describe("generator polynomials", () => {
  const exponents = (poly: Uint8Array): number[] => Array.from(poly, (c) => gfLog(c));

  test("match ISO/IEC 18004 Annex A", () => {
    expect(exponents(generatorPolynomial(7))).toEqual([0, 87, 229, 146, 149, 238, 102, 21]);
    expect(exponents(generatorPolynomial(10))).toEqual([
      0, 251, 67, 46, 61, 118, 70, 64, 94, 32, 45,
    ]);
  });

  test("vanish exactly at alpha^0 .. alpha^(n-1) for every degree QR uses", () => {
    for (let degree = 7; degree <= 30; degree++) {
      const poly = generatorPolynomial(degree);
      for (let i = 0; i < degree; i++) expect(evaluate(poly, gfExp(i))).toBe(0);
      expect(evaluate(poly, gfExp(degree))).not.toBe(0);
    }
  });

  test("a message followed by its remainder is a codeword", () => {
    const data = Uint8Array.from({ length: 40 }, (_, i) => (i * 37 + 11) & 0xff);
    const ec = reedSolomonRemainder(data, 22);
    const codeword = new Uint8Array([...data, ...ec]);
    for (let i = 0; i < 22; i++) expect(evaluate(codeword, gfExp(i))).toBe(0);
  });
});
