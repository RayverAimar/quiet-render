import type { Polygon } from "./flatten";

/**
 * Exact-area anti-aliased coverage of polygons under the nonzero rule (accumulated signed
 * area, clamped to 1), as `width * height` values in 0..1.
 */
export function coverage(
  polygons: readonly Polygon[],
  width: number,
  height: number,
): Float32Array {
  const stride = width + 2;
  const acc = new Float32Array(stride * height);
  for (const polygon of polygons) {
    const n = polygon.length;
    for (let i = 0; i < n; i += 2) {
      const j = (i + 2) % n;
      clippedEdge(
        acc,
        stride,
        width,
        height,
        polygon[i] as number,
        polygon[i + 1] as number,
        polygon[j] as number,
        polygon[j + 1] as number,
      );
    }
  }
  const out = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    let sum = 0;
    for (let x = 0; x < width; x++) {
      sum += acc[y * stride + x] as number;
      out[y * width + x] = Math.min(1, Math.abs(sum));
    }
  }
  return out;
}

/** Splits an edge where it crosses x = 0 or x = width; outside parts collapse onto the border. */
function clippedEdge(
  acc: Float32Array,
  stride: number,
  width: number,
  height: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
): void {
  const cuts = [0, 1];
  for (const bound of [0, width]) {
    const t = (bound - x0) / (x1 - x0);
    if (t > 0 && t < 1) cuts.push(t);
  }
  cuts.sort((a, b) => a - b);
  for (let k = 0; k + 1 < cuts.length; k++) {
    const ta = cuts[k] as number;
    const tb = cuts[k + 1] as number;
    const clampX = (t: number) => Math.min(width, Math.max(0, x0 + (x1 - x0) * t));
    edge(acc, stride, height, clampX(ta), y0 + (y1 - y0) * ta, clampX(tb), y0 + (y1 - y0) * tb);
  }
}

function add(acc: Float32Array, index: number, value: number): void {
  acc[index] = (acc[index] as number) + value;
}

/** Deposits the signed area of one edge, after font-rs by Raph Levien. */
function edge(
  acc: Float32Array,
  stride: number,
  height: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): void {
  if (ay === by) return;
  const dir = ay < by ? 1 : -1;
  let x0 = dir > 0 ? ax : bx;
  let y0 = dir > 0 ? ay : by;
  let x1 = dir > 0 ? bx : ax;
  let y1 = dir > 0 ? by : ay;
  if (y1 <= 0 || y0 >= height) return;
  const dxdy = (x1 - x0) / (y1 - y0);
  if (y0 < 0) {
    x0 -= y0 * dxdy;
    y0 = 0;
  }
  if (y1 > height) {
    x1 -= (y1 - height) * dxdy;
    y1 = height;
  }
  let x = x0;
  for (let y = Math.floor(y0); y < Math.ceil(y1); y++) {
    const row = y * stride;
    const dy = Math.min(y + 1, y1) - Math.max(y, y0);
    const next = x + dxdy * dy;
    const d = dy * dir;
    const left = Math.min(x, next);
    const right = Math.max(x, next);
    const leftFloor = Math.floor(left);
    const rightCeil = Math.ceil(right);
    if (rightCeil <= leftFloor + 1) {
      const mid = 0.5 * (x + next) - leftFloor;
      add(acc, row + leftFloor, d - d * mid);
      add(acc, row + leftFloor + 1, d * mid);
    } else {
      const s = 1 / (right - left);
      const leftFrac = left - leftFloor;
      const a0 = 0.5 * s * (1 - leftFrac) * (1 - leftFrac);
      const rightFrac = right - rightCeil + 1;
      const am = 0.5 * s * rightFrac * rightFrac;
      add(acc, row + leftFloor, d * a0);
      if (rightCeil === leftFloor + 2) {
        add(acc, row + leftFloor + 1, d * (1 - a0 - am));
      } else {
        const a1 = s * (1.5 - leftFrac);
        add(acc, row + leftFloor + 1, d * (a1 - a0));
        for (let xi = leftFloor + 2; xi < rightCeil - 1; xi++) add(acc, row + xi, d * s);
        const a2 = a1 + (rightCeil - leftFloor - 3) * s;
        add(acc, row + rightCeil - 1, d * (1 - a2 - am));
      }
      add(acc, row + rightCeil, d * am);
    }
    x = next;
  }
}
