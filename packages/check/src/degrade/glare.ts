import type { RgbaImage } from "../image";
import { cloneImage } from "../image";

export interface GlareSpot {
  /** Centre as a fraction of the image width and height. */
  readonly x: number;
  readonly y: number;
  /** Gaussian radius as a fraction of the shorter side. */
  readonly radius: number;
  /** 0–1: how far the centre is pushed toward white. */
  readonly strength: number;
}

export function glare(image: RgbaImage, spot: GlareSpot): RgbaImage {
  const out = cloneImage(image);
  const { width, height } = out;
  const d = out.data;
  const cx = spot.x * width;
  const cy = spot.y * height;
  const r = spot.radius * Math.min(width, height);
  const inv = 1 / (2 * r * r);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const dist2 = (x - cx) ** 2 + (y - cy) ** 2;
      const k = spot.strength * Math.exp(-dist2 * inv);
      if (k < 0.002) continue;
      const p = (y * width + x) * 4;
      for (let c = 0; c < 3; c++) d[p + c] = (d[p + c] ?? 0) + (255 - (d[p + c] ?? 0)) * k;
    }
  }
  return out;
}
