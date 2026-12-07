import type { ErrorCorrectionLevel, MaskPattern } from "./types";

const FORMAT_GENERATOR = 0x537;
const FORMAT_MASK = 0x5412;
const VERSION_GENERATOR = 0x1f25;

// The format field's level bits are not in L, M, Q, H order (Table 12).
const ECL_FORMAT_BITS: Record<ErrorCorrectionLevel, number> = {
  L: 0b01,
  M: 0b00,
  Q: 0b11,
  H: 0b10,
};

function bchRemainder(data: number, generator: number, degree: number): number {
  let value = data << degree;
  for (let bit = 31 - Math.clz32(value); bit >= degree; bit--) {
    if ((value >>> bit) & 1) value ^= generator << (bit - degree);
  }
  return value;
}

export function formatBits(ecl: ErrorCorrectionLevel, mask: MaskPattern): number {
  const data = (ECL_FORMAT_BITS[ecl] << 3) | mask;
  return ((data << 10) | bchRemainder(data, FORMAT_GENERATOR, 10)) ^ FORMAT_MASK;
}

export function versionBits(version: number): number {
  return (version << 12) | bchRemainder(version, VERSION_GENERATOR, 12);
}
