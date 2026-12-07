import { pad, type Rgb, type RgbaImage } from "../image";
import { sampleBilinear } from "./sample";

type Point = readonly [number, number];
type Homography = readonly number[];

/** Solves the 8 unknowns of the homography taking `from[i]` to `to[i]` (Gaussian elimination). */
function homography(from: readonly Point[], to: readonly Point[]): Homography {
  const rows: number[][] = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = from[i] ?? [0, 0];
    const [u, v] = to[i] ?? [0, 0];
    rows.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u]);
    rows.push([0, 0, 0, x, y, 1, -v * x, -v * y, v]);
  }
  for (let c = 0; c < 8; c++) {
    let pivot = c;
    for (let r = c + 1; r < 8; r++) {
      if (Math.abs(rows[r]?.[c] ?? 0) > Math.abs(rows[pivot]?.[c] ?? 0)) pivot = r;
    }
    const top = rows[pivot] ?? [];
    rows[pivot] = rows[c] ?? [];
    rows[c] = top;
    const lead = top[c] ?? 1;
    for (let r = 0; r < 8; r++) {
      const row = rows[r] ?? [];
      if (r === c) continue;
      const f = (row[c] ?? 0) / lead;
      for (let k = c; k < 9; k++) row[k] = (row[k] ?? 0) - f * (top[k] ?? 0);
    }
  }
  const h = rows.map((row, i) => (row[8] ?? 0) / (row[i] ?? 1));
  return [...h, 1];
}

function project(h: Homography, x: number, y: number): Point {
  const w = (h[6] ?? 0) * x + (h[7] ?? 0) * y + (h[8] ?? 1);
  return [
    ((h[0] ?? 0) * x + (h[1] ?? 0) * y + (h[2] ?? 0)) / w,
    ((h[3] ?? 0) * x + (h[4] ?? 0) * y + (h[5] ?? 0)) / w,
  ];
}

/**
 * Rotates by `rotateDeg` and tilts the right edge away by `perspective` (0.1 shortens it by 10%),
 * after padding with `fill` so the corners stay in frame.
 */
export function warp(
  image: RgbaImage,
  rotateDeg: number,
  perspective: number,
  fill: Rgb,
): RgbaImage {
  const margin = Math.ceil(Math.max(image.width, image.height) * 0.15);
  const src = pad(image, margin, fill);
  const { width, height } = src;
  const cx = width / 2;
  const cy = height / 2;
  const angle = (rotateDeg * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const corners: Point[] = [
    [0, 0],
    [width, 0],
    [width, height],
    [0, height],
  ];
  const placed = corners.map(([x, y]): Point => {
    const shrink = x > cx ? 1 - perspective : 1;
    const px = x - cx;
    const py = (y - cy) * shrink;
    return [cx + px * cos - py * sin, cy + px * sin + py * cos];
  });
  const back = homography(placed, corners);
  const out = new Uint8ClampedArray(src.data.length);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [sx, sy] = project(back, x + 0.5, y + 0.5);
      sampleBilinear(src, sx - 0.5, sy - 0.5, fill, out, (y * width + x) * 4);
    }
  }
  return { data: out, width, height };
}
