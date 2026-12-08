import { getVersionCapacity } from "./capacity";
import { encodeText } from "./encode";
import { DataTooLongError } from "./errors";
import { MAX_VERSION } from "./tables";
import type { EncodeOptions } from "./types";

const encoder = new TextEncoder();

/** UTF-8 bytes that always fit the largest symbol, whatever the text; the ECI designator included. */
export function largestByteCapacity(options: EncodeOptions = {}): number {
  // ECI 26 costs 12 bits, so two of the byte segment's bytes, when the text is not ASCII.
  const eci = options.eci === true ? 2 : 0;
  return getVersionCapacity(MAX_VERSION, options.ecl ?? "M", "byte") - eci;
}

/** Whether the text fits a version 40 symbol; most texts are settled by length, without encoding. */
export function fitsLargest(text: string, options: EncodeOptions = {}): boolean {
  if (encoder.encode(text).length <= largestByteCapacity(options)) return true;
  try {
    encodeText(text, { ...options, maxVersion: MAX_VERSION });
    return true;
  } catch (error) {
    if (error instanceof DataTooLongError) return false;
    throw error;
  }
}
