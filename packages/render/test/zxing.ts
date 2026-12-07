import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { prepareZXingModule, readBarcodes } from "zxing-wasm/reader";
import type { RgbaImage } from "../src/index";

const require = createRequire(import.meta.url);

// Loading the wasm from node_modules keeps the tests offline; the default would fetch it from a CDN.
prepareZXingModule({
  overrides: {
    wasmBinary: readFileSync(require.resolve("zxing-wasm/reader/zxing_reader.wasm"))
      .buffer as ArrayBuffer,
  },
});

/** Composites over white, as paper or a screen would show a transparent background. */
export function onWhite(image: RgbaImage): RgbaImage {
  const data = new Uint8ClampedArray(image.data.length);
  for (let p = 0; p < data.length; p += 4) {
    const a = (image.data[p + 3] as number) / 255;
    for (let c = 0; c < 3; c++) data[p + c] = (image.data[p + c] as number) * a + 255 * (1 - a);
    data[p + 3] = 255;
  }
  return { data, width: image.width, height: image.height };
}

export async function decode(image: RgbaImage): Promise<Uint8Array | undefined> {
  const flat = onWhite(image);
  const [result] = await readBarcodes(
    { data: flat.data, width: flat.width, height: flat.height, colorSpace: "srgb" },
    { formats: ["QRCode"], tryHarder: true, maxNumberOfSymbols: 1 },
  );
  return result?.isValid ? result.bytes : undefined;
}
