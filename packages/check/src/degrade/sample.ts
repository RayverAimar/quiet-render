import type { Rgb, RgbaImage } from "../image";

/** Bilinear sample into `out[q..q+2]`; outside the image reads as `fill`. */
export function sampleBilinear(
  image: RgbaImage,
  x: number,
  y: number,
  fill: Rgb,
  out: { [i: number]: number },
  q: number,
): void {
  const { width, height, data } = image;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  let r = 0;
  let g = 0;
  let b = 0;
  for (let j = 0; j < 2; j++) {
    for (let i = 0; i < 2; i++) {
      const w = (i === 0 ? 1 - fx : fx) * (j === 0 ? 1 - fy : fy);
      if (w === 0) continue;
      const sx = x0 + i;
      const sy = y0 + j;
      if (sx < 0 || sy < 0 || sx >= width || sy >= height) {
        r += fill.r * w;
        g += fill.g * w;
        b += fill.b * w;
        continue;
      }
      const p = (sy * width + sx) * 4;
      r += (data[p] ?? 0) * w;
      g += (data[p + 1] ?? 0) * w;
      b += (data[p + 2] ?? 0) * w;
    }
  }
  out[q] = r;
  out[q + 1] = g;
  out[q + 2] = b;
  out[q + 3] = 255;
}
