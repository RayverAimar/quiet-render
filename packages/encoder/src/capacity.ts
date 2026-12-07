import { countBits, type DataMode } from "./segments";
import { dataCodewordCount } from "./tables";
import type { Block, ErrorCorrectionLevel, QrCode } from "./types";

export function isDark(qr: QrCode, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= qr.size || y >= qr.size) return false;
  return qr.modules[y * qr.size + x] === 1;
}

/** Codeword errors the block can correct; erasures would allow twice as many. */
export function ecCapacity(block: Block): number {
  return Math.floor(block.ecCodewords / 2);
}

/** Most characters a single segment of this mode can carry in the given symbol. */
export function getVersionCapacity(
  version: number,
  ecl: ErrorCorrectionLevel,
  mode: DataMode,
): number {
  const cci = countBits(mode, version);
  const bits = dataCodewordCount(version, ecl) * 8 - 4 - cci;
  let chars: number;
  if (mode === "numeric") {
    const rest = bits % 10;
    chars = Math.floor(bits / 10) * 3 + (rest >= 7 ? 2 : rest >= 4 ? 1 : 0);
  } else if (mode === "alphanumeric") {
    chars = Math.floor(bits / 11) * 2 + (bits % 11 >= 6 ? 1 : 0);
  } else {
    chars = Math.floor(bits / 8);
  }
  return Math.min(chars, (1 << cci) - 1);
}
