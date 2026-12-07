import type { RgbaImage } from "../image";
import { sampleBilinear } from "./sample";

/** Linear motion blur: averages `length` pixels along `angleDeg`, edges clamped. */
export function motionBlur(image: RgbaImage, length: number, angleDeg: number): RgbaImage {
  if (length <= 1) return image;
  const { width, height } = image;
  const samples = Math.ceil(length) + 1;
  const dx = Math.cos((angleDeg * Math.PI) / 180);
  const dy = Math.sin((angleDeg * Math.PI) / 180);
  const out = new Uint8ClampedArray(image.data.length);
  const scratch = new Float32Array(4);
  const edge = { r: 0, g: 0, b: 0 };
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (let k = 0; k < samples; k++) {
        const t = (k / (samples - 1) - 0.5) * length;
        const sx = Math.min(width - 1, Math.max(0, x + t * dx));
        const sy = Math.min(height - 1, Math.max(0, y + t * dy));
        sampleBilinear(image, sx, sy, edge, scratch, 0);
        r += scratch[0] ?? 0;
        g += scratch[1] ?? 0;
        b += scratch[2] ?? 0;
      }
      const q = (y * width + x) * 4;
      out[q] = r / samples;
      out[q + 1] = g / samples;
      out[q + 2] = b / samples;
      out[q + 3] = 255;
    }
  }
  return { data: out, width, height };
}
