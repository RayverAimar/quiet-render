import {
  prepareZXingModule,
  purgeZXingModule,
  type ReaderOptions,
  readBarcodes,
} from "zxing-wasm/reader";
import { extendEdges, type RgbaImage } from "../image";
import { assertImage } from "../validate";
import type { Decoded, Decoder } from "./types";

/** Where the reader wasm comes from. There is no default: zxing-wasm's own default is a CDN. */
export type ZxingWasmSource =
  | { readonly wasmUrl: string | URL }
  | { readonly wasmBinary: ArrayBuffer };

export interface ZxingOptions {
  readonly tryHarder?: boolean;
  readonly tryInvert?: boolean;
  readonly tryDownscale?: boolean;
  readonly maxSymbols?: number;
}

// zxing's local binarizer thresholds 8 × 8 pixel blocks. When modules land exactly on that grid
// (8 px per module), blocks inside a mid-grey module are flat and can inherit a threshold below it
// from a dark frame nearby, a failure no camera frame reproduces; a miss is retried off the grid.
const HALF_BINARIZER_BLOCK = 4;

export class ZxingNotReadyError extends Error {
  constructor() {
    super("initZxing must resolve before decoding");
    this.name = "ZxingNotReadyError";
  }
}

let ready = false;
let loaded: string | ArrayBuffer | undefined;
let queue: Promise<void> = Promise.resolve();

async function load(source: ZxingWasmSource): Promise<void> {
  const key = "wasmBinary" in source ? source.wasmBinary : String(source.wasmUrl);
  if (ready && key === loaded) return;
  ready = false;
  loaded = undefined;
  const overrides =
    typeof key === "string" ? { locateFile: (): string => key } : { wasmBinary: key };
  try {
    await prepareZXingModule({ overrides, fireImmediately: true });
  } catch (error) {
    // The rejected instantiation stays cached otherwise, so a retry would fail the same way.
    purgeZXingModule();
    throw error;
  }
  loaded = key;
  ready = true;
}

/** Calls run in order, so a failing call only purges its own module; the last call wins. */
export function initZxing(source: ZxingWasmSource): Promise<void> {
  const run = queue.then(() => load(source));
  queue = run.catch(() => undefined);
  return run;
}

export function isZxingReady(): boolean {
  return ready;
}

export async function decodeZxing(
  image: RgbaImage,
  options: ZxingOptions = {},
): Promise<readonly Decoded[]> {
  if (!ready) throw new ZxingNotReadyError();
  assertImage(image);
  const reader: ReaderOptions = {
    formats: ["QRCode"],
    tryHarder: options.tryHarder ?? true,
    tryInvert: options.tryInvert ?? true,
    tryRotate: false,
    tryDownscale: options.tryDownscale ?? true,
    maxNumberOfSymbols: options.maxSymbols ?? 1,
  };
  let results = await read(image, reader);
  if (!results.some((r) => r.isValid)) {
    results = await read(extendEdges(image, HALF_BINARIZER_BLOCK), reader);
  }
  return results.filter((r) => r.isValid).map((r) => ({ bytes: r.bytes, text: r.text }));
}

function read(image: RgbaImage, reader: ReaderOptions) {
  // zxing only reads these fields; the DOM's ImageData type also asks for a colour space.
  return readBarcodes({ ...image, colorSpace: "srgb" as const }, reader);
}

export function zxingDecoder(options: ZxingOptions = {}): Decoder {
  return (image) => decodeZxing(image, options);
}
