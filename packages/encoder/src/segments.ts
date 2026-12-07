import type { BitBuffer } from "./bits";
import type { Segment } from "./types";

export type InputSegment =
  | { readonly mode: "numeric"; readonly text: string }
  | { readonly mode: "alphanumeric"; readonly text: string }
  | { readonly mode: "byte"; readonly bytes: Uint8Array }
  | { readonly mode: "eci"; readonly assignment: number };

export type DataMode = "numeric" | "alphanumeric" | "byte";

export const UTF8_ECI = 26;

const ALPHANUMERIC_CHARSET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:";

const MODE_INDICATOR = { numeric: 0b0001, alphanumeric: 0b0010, byte: 0b0100, eci: 0b0111 };

const COUNT_BITS: Record<DataMode, readonly [number, number, number]> = {
  numeric: [10, 12, 14],
  alphanumeric: [9, 11, 13],
  byte: [8, 16, 16],
};

export function countBits(mode: DataMode, version: number): number {
  const group = version <= 9 ? 0 : version <= 26 ? 1 : 2;
  return COUNT_BITS[mode][group];
}

export function isNumericCode(code: number): boolean {
  return code >= 0x30 && code <= 0x39;
}

export function alphanumericValue(code: number): number {
  return code < 0x80 ? ALPHANUMERIC_CHARSET.indexOf(String.fromCharCode(code)) : -1;
}

function segmentLength(segment: InputSegment): number {
  switch (segment.mode) {
    case "numeric":
    case "alphanumeric":
      return segment.text.length;
    case "byte":
      return segment.bytes.length;
    case "eci":
      return 0;
  }
}

export function validateSegment(segment: InputSegment): void {
  switch (segment.mode) {
    case "numeric":
      for (let i = 0; i < segment.text.length; i++) {
        if (!isNumericCode(segment.text.charCodeAt(i))) {
          throw new RangeError("Numeric segment contains a non-digit character");
        }
      }
      return;
    case "alphanumeric":
      for (let i = 0; i < segment.text.length; i++) {
        if (alphanumericValue(segment.text.charCodeAt(i)) < 0) {
          throw new RangeError("Alphanumeric segment contains a character outside its charset");
        }
      }
      return;
    case "byte":
      return;
    case "eci":
      if (!Number.isInteger(segment.assignment) || segment.assignment < 0) {
        throw new RangeError("ECI assignment must be a non-negative integer");
      }
      if (segment.assignment > 999999) throw new RangeError("ECI assignment exceeds 999999");
  }
}

function eciDesignatorBits(assignment: number): number {
  return assignment < 1 << 7 ? 8 : assignment < 1 << 14 ? 16 : 24;
}

/** Bits a segment takes in a symbol of this version, or Infinity if its count does not fit. */
export function segmentBits(segment: InputSegment, version: number): number {
  if (segment.mode === "eci") return 4 + eciDesignatorBits(segment.assignment);
  const n = segmentLength(segment);
  const cci = countBits(segment.mode, version);
  if (n >= 1 << cci) return Number.POSITIVE_INFINITY;
  const data =
    segment.mode === "numeric"
      ? 10 * Math.floor(n / 3) + (n % 3 === 0 ? 0 : n % 3 === 1 ? 4 : 7)
      : segment.mode === "alphanumeric"
        ? 11 * Math.floor(n / 2) + 6 * (n % 2)
        : 8 * n;
  return 4 + cci + data;
}

export function totalBits(segments: readonly InputSegment[], version: number): number {
  return segments.reduce((sum, s) => sum + segmentBits(s, version), 0);
}

export function writeSegment(buffer: BitBuffer, segment: InputSegment, version: number): void {
  buffer.append(MODE_INDICATOR[segment.mode], 4);
  switch (segment.mode) {
    case "eci": {
      const a = segment.assignment;
      if (a < 1 << 7) buffer.append(a, 8);
      else if (a < 1 << 14) buffer.append((0b10 << 14) | a, 16);
      else buffer.append((0b110 << 21) | a, 24);
      return;
    }
    case "numeric": {
      const { text } = segment;
      buffer.append(text.length, countBits("numeric", version));
      for (let i = 0; i < text.length; i += 3) {
        const chunk = text.slice(i, i + 3);
        buffer.append(Number.parseInt(chunk, 10), chunk.length * 3 + 1);
      }
      return;
    }
    case "alphanumeric": {
      const { text } = segment;
      buffer.append(text.length, countBits("alphanumeric", version));
      for (let i = 0; i + 1 < text.length; i += 2) {
        const pair =
          alphanumericValue(text.charCodeAt(i)) * 45 + alphanumericValue(text.charCodeAt(i + 1));
        buffer.append(pair, 11);
      }
      if (text.length % 2 === 1) {
        buffer.append(alphanumericValue(text.charCodeAt(text.length - 1)), 6);
      }
      return;
    }
    case "byte":
      buffer.append(segment.bytes.length, countBits("byte", version));
      for (const b of segment.bytes) buffer.append(b, 8);
  }
}

export function describeSegment(segment: InputSegment): Segment {
  return segment.mode === "eci"
    ? { mode: "eci", count: segment.assignment }
    : { mode: segment.mode, count: segmentLength(segment) };
}
