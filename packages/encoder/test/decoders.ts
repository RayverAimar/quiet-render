import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import jsQR from "jsqr";
import { prepareZXingModule, readBarcodes } from "zxing-wasm/reader";
import type { QrCode } from "../src/index";

const require = createRequire(import.meta.url);

// Loading the wasm from node_modules keeps the tests offline; the default would fetch it from a CDN.
prepareZXingModule({
  overrides: {
    wasmBinary: readFileSync(require.resolve("zxing-wasm/reader/zxing_reader.wasm"))
      .buffer as ArrayBuffer,
  },
});

const QUIET_ZONE = 4;

export function rasterize(qr: QrCode, scale = 3) {
  const side = (qr.size + 2 * QUIET_ZONE) * scale;
  const data = new Uint8ClampedArray(side * side * 4).fill(255);
  for (let y = 0; y < qr.size; y++) {
    for (let x = 0; x < qr.size; x++) {
      if (qr.modules[y * qr.size + x] !== 1) continue;
      for (let dy = 0; dy < scale; dy++) {
        const row = ((y + QUIET_ZONE) * scale + dy) * side;
        for (let dx = 0; dx < scale; dx++) {
          const p = (row + (x + QUIET_ZONE) * scale + dx) * 4;
          data[p] = 0;
          data[p + 1] = 0;
          data[p + 2] = 0;
        }
      }
    }
  }
  return { data, width: side, height: side, colorSpace: "srgb" as const };
}

export interface Decoded {
  readonly text: string;
  readonly bytes: Uint8Array;
  readonly version: string;
  readonly ecLevel: string;
}

export async function decodeWithZxing(qr: QrCode): Promise<Decoded | undefined> {
  const [result] = await readBarcodes(rasterize(qr), {
    formats: ["QRCode"],
    tryHarder: true,
    maxNumberOfSymbols: 1,
  });
  if (!result?.isValid) return undefined;
  return {
    text: result.text,
    bytes: result.bytes,
    version: result.version,
    ecLevel: result.ecLevel,
  };
}

export function decodeWithJsqr(qr: QrCode): { text: string; bytes: Uint8Array } | undefined {
  const image = rasterize(qr);
  const result = jsQR(image.data, image.width, image.height, { inversionAttempts: "dontInvert" });
  if (!result) return undefined;
  return { text: result.data, bytes: Uint8Array.from(result.binaryData) };
}
