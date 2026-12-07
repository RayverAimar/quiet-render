import type { RgbaImage } from "../image";

export interface Decoded {
  readonly bytes: Uint8Array;
  readonly text: string;
}

export type Decoder = (image: RgbaImage) => Promise<readonly Decoded[]>;

export type Match = "exact" | "mismatch" | "none";

export function bytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

/** Exact when any symbol carries exactly the expected bytes. */
export function matchOf(results: readonly Decoded[], expected: Uint8Array): Match {
  if (results.length === 0) return "none";
  return results.some((r) => bytesEqual(r.bytes, expected)) ? "exact" : "mismatch";
}

/** A second-opinion decoder; its name is reported when it disagrees. */
export interface NamedDecoder {
  readonly name: string;
  readonly decode: Decoder;
}

export interface AdvisoryResult {
  readonly decoder: string;
  readonly match: Match;
}
