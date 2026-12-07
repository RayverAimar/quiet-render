import type { ErrorCorrectionLevel } from "./types";

export const MIN_VERSION = 1;
export const MAX_VERSION = 40;

export const ECL_ORDER: readonly ErrorCorrectionLevel[] = ["L", "M", "Q", "H"];

// ISO/IEC 18004 Table 9, indexed by version (index 0 unused).
const EC_CODEWORDS_PER_BLOCK: Record<ErrorCorrectionLevel, readonly number[]> = {
  L: [
    0, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30,
    30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30,
  ],
  M: [
    0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28,
    28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28,
  ],
  Q: [
    0, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30,
    30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30,
  ],
  H: [
    0, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30,
    30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30,
  ],
};

const BLOCK_COUNT: Record<ErrorCorrectionLevel, readonly number[]> = {
  L: [
    0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14,
    15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25,
  ],
  M: [
    0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25,
    26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49,
  ],
  Q: [
    0, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34,
    34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68,
  ],
  H: [
    0, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37,
    40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81,
  ],
};

// ISO/IEC 18004 Annex E.
const ALIGNMENT_POSITIONS: readonly (readonly number[])[] = [
  [],
  [],
  [6, 18],
  [6, 22],
  [6, 26],
  [6, 30],
  [6, 34],
  [6, 22, 38],
  [6, 24, 42],
  [6, 26, 46],
  [6, 28, 50],
  [6, 30, 54],
  [6, 32, 58],
  [6, 34, 62],
  [6, 26, 46, 66],
  [6, 26, 48, 70],
  [6, 26, 50, 74],
  [6, 30, 54, 78],
  [6, 30, 56, 82],
  [6, 30, 58, 86],
  [6, 34, 62, 90],
  [6, 28, 50, 72, 94],
  [6, 26, 50, 74, 98],
  [6, 30, 54, 78, 102],
  [6, 28, 54, 80, 106],
  [6, 32, 58, 84, 110],
  [6, 30, 58, 86, 114],
  [6, 34, 62, 90, 118],
  [6, 26, 50, 74, 98, 122],
  [6, 30, 54, 78, 102, 126],
  [6, 26, 52, 78, 104, 130],
  [6, 30, 56, 82, 108, 134],
  [6, 34, 60, 86, 112, 138],
  [6, 30, 58, 86, 114, 142],
  [6, 34, 62, 90, 118, 146],
  [6, 30, 54, 78, 102, 126, 150],
  [6, 24, 50, 76, 102, 128, 154],
  [6, 28, 54, 80, 106, 132, 158],
  [6, 32, 58, 84, 110, 136, 162],
  [6, 26, 54, 82, 110, 138, 166],
  [6, 30, 58, 86, 114, 142, 170],
];

export function assertVersion(version: number): void {
  if (!Number.isInteger(version) || version < MIN_VERSION || version > MAX_VERSION) {
    throw new RangeError(`Version must be an integer from 1 to 40, got ${version}`);
  }
}

export function symbolSize(version: number): number {
  return 17 + 4 * version;
}

export function alignmentPositions(version: number): readonly number[] {
  assertVersion(version);
  return ALIGNMENT_POSITIONS[version] ?? [];
}

export function dataModuleCount(version: number): number {
  assertVersion(version);
  const size = symbolSize(version);
  const align = alignmentPositions(version).length;
  const alignPatterns = align === 0 ? 0 : align * align - 3;
  // Timing modules inside alignment patterns are already counted by the alignment term.
  const timingOverlap = align === 0 ? 0 : 2 * (align - 2) * 5;
  const finders = 3 * 64;
  const timing = 2 * (size - 16);
  const format = 31;
  const versionInfo = version >= 7 ? 36 : 0;
  return size * size - finders - timing - alignPatterns * 25 + timingOverlap - format - versionInfo;
}

export function totalCodewords(version: number): number {
  return Math.floor(dataModuleCount(version) / 8);
}

export function remainderBits(version: number): number {
  return dataModuleCount(version) % 8;
}

export interface BlockLayout {
  readonly ecCodewordsPerBlock: number;
  /** Data codewords per block, short blocks (group 1) first as the standard orders them. */
  readonly dataCodewords: readonly number[];
}

export function blockLayout(version: number, ecl: ErrorCorrectionLevel): BlockLayout {
  assertVersion(version);
  const count = BLOCK_COUNT[ecl][version] ?? 0;
  const ec = EC_CODEWORDS_PER_BLOCK[ecl][version] ?? 0;
  const total = totalCodewords(version);
  const shortLength = Math.floor(total / count);
  const longBlocks = total % count;
  const dataCodewords: number[] = [];
  for (let i = 0; i < count; i++) {
    dataCodewords.push(shortLength - ec + (i >= count - longBlocks ? 1 : 0));
  }
  return { ecCodewordsPerBlock: ec, dataCodewords };
}

export function dataCodewordCount(version: number, ecl: ErrorCorrectionLevel): number {
  const layout = blockLayout(version, ecl);
  return layout.dataCodewords.reduce((sum, n) => sum + n, 0);
}
