export type ErrorCorrectionLevel = "L" | "M" | "Q" | "H";

export type MaskPattern = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;

/** What a module is part of. Only `Data` modules may be covered or restyled freely. */
export const ModuleKind = {
  Data: 0,
  Finder: 1,
  Separator: 2,
  Timing: 3,
  Alignment: 4,
  Format: 5,
  Version: 6,
  DarkModule: 7,
} as const;
export type ModuleKind = (typeof ModuleKind)[keyof typeof ModuleKind];

export type SegmentMode = "numeric" | "alphanumeric" | "byte" | "eci";

export interface Segment {
  readonly mode: SegmentMode;
  /** Characters for numeric/alphanumeric, bytes for byte mode, the assignment number for ECI. */
  readonly count: number;
}

export interface EncodeOptions {
  /** Minimum error correction level. Default "M". */
  readonly ecl?: ErrorCorrectionLevel;
  /** Smallest version to consider (1–40). Default 1. */
  readonly minVersion?: number;
  /** Largest version to consider (1–40). Default 40. */
  readonly maxVersion?: number;
  /** Fixed mask, or "auto" to pick the lowest penalty. Default "auto". */
  readonly mask?: MaskPattern | "auto";
  /** Raise the level when the payload still fits in the same version. Default true. */
  readonly boostEcl?: boolean;
  /**
   * Prefix non-ASCII text with an ECI 26 (UTF-8) designator. Default false: most phone scanners
   * detect UTF-8 on their own, and a few older ones mishandle ECI.
   */
  readonly eci?: boolean;
}

export interface Block {
  /** Number of data codewords in this block. */
  readonly dataCodewords: number;
  /** Number of error correction codewords in this block. */
  readonly ecCodewords: number;
  /** Indices (into the final interleaved codeword sequence) that belong to this block. */
  readonly codewordIndices: readonly number[];
}

export interface QrCode {
  readonly version: number;
  /** Modules per side: 17 + 4 * version. */
  readonly size: number;
  readonly ecl: ErrorCorrectionLevel;
  readonly mask: MaskPattern;
  /** Row-major, 1 = dark. Length size * size. */
  readonly modules: Uint8Array;
  /** Row-major ModuleKind per module. */
  readonly kinds: Uint8Array;
  /**
   * Row-major index of the interleaved codeword each module carries, or -1 for function
   * patterns and remainder bits. This is what makes an exact logo budget possible.
   */
  readonly codewordOf: Int16Array;
  /** Error correction blocks, in the order the standard defines them. */
  readonly blocks: readonly Block[];
  /** For each interleaved codeword index, the block it belongs to. */
  readonly blockOfCodeword: Uint16Array;
  /** The segments actually used to encode the payload. */
  readonly segments: readonly Segment[];
}
