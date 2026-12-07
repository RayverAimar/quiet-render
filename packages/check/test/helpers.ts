import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { type EncodeOptions, encodeText, type QrCode } from "@quiet-render/encoder";
import { initZxing } from "../src/decoder/zxing";
import { createImage, type Rgb, type RgbaImage, WHITE } from "../src/image";
import type { DesignFacts } from "../src/static";

const require = createRequire(import.meta.url);

export async function initZxingFromNodeModules(): Promise<void> {
  const file = readFileSync(require.resolve("zxing-wasm/reader/zxing_reader.wasm"));
  const wasmBinary = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength);
  await initZxing({ wasmBinary: wasmBinary as ArrayBuffer });
}

export const BLACK: Rgb = { r: 0, g: 0, b: 0 };

export interface Raster {
  readonly scale?: number;
  readonly quietZone?: number;
  readonly foreground?: Rgb;
  /** `null` leaves the background transparent. */
  readonly background?: Rgb | null;
}

export function rasterize(qr: QrCode, raster: Raster = {}): RgbaImage {
  const scale = raster.scale ?? 8;
  const quiet = raster.quietZone ?? 4;
  const fg = raster.foreground ?? BLACK;
  const bg = raster.background === undefined ? WHITE : raster.background;
  const side = (qr.size + 2 * quiet) * scale;
  const image = createImage(side, side, bg ?? BLACK);
  if (bg === null) image.data.fill(0);
  for (let y = 0; y < qr.size; y++) {
    for (let x = 0; x < qr.size; x++) {
      if (qr.modules[y * qr.size + x] !== 1) continue;
      for (let dy = 0; dy < scale; dy++) {
        for (let dx = 0; dx < scale; dx++) {
          const p = (((y + quiet) * scale + dy) * side + (x + quiet) * scale + dx) * 4;
          image.data[p] = fg.r;
          image.data[p + 1] = fg.g;
          image.data[p + 2] = fg.b;
          image.data[p + 3] = 255;
        }
      }
    }
  }
  return image;
}

export function symbol(version: number, options: EncodeOptions = {}): { qr: QrCode; text: string } {
  const text = `ex.co/menu/${version}`;
  const qr = encodeText(text, {
    ecl: "M",
    boostEcl: false,
    minVersion: version,
    maxVersion: version,
    ...options,
  });
  return { qr, text };
}

export function facts(qr: QrCode, overrides: Partial<DesignFacts> = {}): DesignFacts {
  return {
    foreground: [BLACK],
    background: WHITE,
    quietZone: 4,
    moduleScale: 1,
    ecl: qr.ecl,
    totalModules: qr.size + 8,
    ...overrides,
  };
}

export const utf8 = (text: string): Uint8Array => new TextEncoder().encode(text);
