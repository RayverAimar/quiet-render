import { mapChannels, type RgbaImage } from "../image";

/** Scales every channel toward mid grey; `factor` 1 keeps the image, 0 makes it flat grey. */
export function reduceContrast(image: RgbaImage, factor: number): RgbaImage {
  return mapChannels(image, (v) => 128 + (v - 128) * factor);
}

/** Dim scene: `gain` scales exposure, `gamma` > 1 crushes the shadows. */
export function lowLight(image: RgbaImage, gamma: number, gain: number): RgbaImage {
  const table = new Uint8ClampedArray(256);
  for (let v = 0; v < 256; v++) table[v] = 255 * gain * (v / 255) ** gamma;
  return mapChannels(image, (v) => table[v] ?? 0);
}

export function grayscale(image: RgbaImage): RgbaImage {
  const out = mapChannels(image, (v) => v);
  const d = out.data;
  for (let p = 0; p < d.length; p += 4) {
    const luma = 0.299 * (d[p] ?? 0) + 0.587 * (d[p + 1] ?? 0) + 0.114 * (d[p + 2] ?? 0);
    d[p] = luma;
    d[p + 1] = luma;
    d[p + 2] = luma;
  }
  return out;
}
