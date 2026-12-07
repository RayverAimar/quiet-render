const PRIMITIVE_POLYNOMIAL = 0x11d;

/** EXP is doubled so mul can index LOG[a] + LOG[b] without a modulo. */
const EXP = new Uint8Array(512);
const LOG = new Uint8Array(256);

{
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= PRIMITIVE_POLYNOMIAL;
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255] ?? 0;
}

function at(table: Uint8Array, index: number): number {
  return table[index] ?? 0;
}

export function gfExp(power: number): number {
  return at(EXP, ((power % 255) + 255) % 255);
}

export function gfLog(value: number): number {
  if (value <= 0 || value > 255) throw new RangeError(`log of ${value} is undefined`);
  return at(LOG, value);
}

export function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return at(EXP, at(LOG, a) + at(LOG, b));
}

export function gfDiv(a: number, b: number): number {
  if (b === 0) throw new RangeError("Division by zero in GF(256)");
  if (a === 0) return 0;
  return at(EXP, at(LOG, a) + 255 - at(LOG, b));
}

export function gfInverse(a: number): number {
  return gfDiv(1, a);
}

const generatorCache = new Map<number, Uint8Array>();

/** prod (x - alpha^i) for i < degree, highest power first, leading 1 kept to match Annex A. */
export function generatorPolynomial(degree: number): Uint8Array {
  if (!Number.isInteger(degree) || degree < 1 || degree > 254) {
    throw new RangeError(`Unsupported generator degree ${degree}`);
  }
  const cached = generatorCache.get(degree);
  if (cached) return cached;
  let poly = new Uint8Array([1]);
  for (let i = 0; i < degree; i++) {
    const root = gfExp(i);
    const next = new Uint8Array(poly.length + 1);
    for (let j = 0; j < poly.length; j++) {
      const c = at(poly, j);
      next[j] = at(next, j) ^ c;
      next[j + 1] = at(next, j + 1) ^ gfMul(c, root);
    }
    poly = next;
  }
  generatorCache.set(degree, poly);
  return poly;
}

export function reedSolomonRemainder(data: Uint8Array, degree: number): Uint8Array {
  const generator = generatorPolynomial(degree);
  const remainder = new Uint8Array(degree);
  for (let i = 0; i < data.length; i++) {
    const factor = at(data, i) ^ at(remainder, 0);
    remainder.copyWithin(0, 1);
    remainder[degree - 1] = 0;
    if (factor === 0) continue;
    const logFactor = at(LOG, factor);
    for (let j = 0; j < degree; j++) {
      const g = at(generator, j + 1);
      if (g !== 0) remainder[j] = at(remainder, j) ^ at(EXP, logFactor + at(LOG, g));
    }
  }
  return remainder;
}
