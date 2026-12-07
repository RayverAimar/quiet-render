import type { RgbaImage } from "../image";

interface Taps {
  readonly start: Int32Array;
  readonly count: Int32Array;
  readonly weights: Float32Array;
  readonly stride: number;
}

/** Box-filter weights: each output sample averages the source span it covers. */
function areaTaps(from: number, to: number): Taps {
  const ratio = from / to;
  const stride = Math.ceil(ratio) + 1;
  const start = new Int32Array(to);
  const count = new Int32Array(to);
  const weights = new Float32Array(to * stride);
  for (let o = 0; o < to; o++) {
    const lo = o * ratio;
    const hi = lo + ratio;
    const first = Math.floor(lo);
    const last = Math.min(from - 1, Math.ceil(hi) - 1);
    start[o] = first;
    count[o] = last - first + 1;
    for (let s = first; s <= last; s++) {
      const covered = Math.min(hi, s + 1) - Math.max(lo, s);
      weights[o * stride + (s - first)] = covered / ratio;
    }
  }
  return { start, count, weights, stride };
}

/** Pixel strides between lines and between samples along a line. */
interface Layout {
  readonly line: number;
  readonly sample: number;
}

function resamplePass(
  src: ArrayLike<number>,
  dst: { [i: number]: number },
  taps: Taps,
  lines: number,
  from: Layout,
  to: Layout,
): void {
  const samples = taps.start.length;
  for (let l = 0; l < lines; l++) {
    for (let o = 0; o < samples; o++) {
      const first = taps.start[o] ?? 0;
      const n = taps.count[o] ?? 0;
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let k = 0; k < n; k++) {
        const w = taps.weights[o * taps.stride + k] ?? 0;
        const p = (l * from.line + (first + k) * from.sample) * 4;
        r += (src[p] ?? 0) * w;
        g += (src[p + 1] ?? 0) * w;
        b += (src[p + 2] ?? 0) * w;
        a += (src[p + 3] ?? 0) * w;
      }
      const q = (l * to.line + o * to.sample) * 4;
      dst[q] = r;
      dst[q + 1] = g;
      dst[q + 2] = b;
      dst[q + 3] = a;
    }
  }
}

/** Area-average downscale by `factor` (< 1); larger factors return the input unchanged. */
export function downscale(image: RgbaImage, factor: number): RgbaImage {
  if (factor >= 1) return image;
  const { width, height, data } = image;
  const outW = Math.max(1, Math.round(width * factor));
  const outH = Math.max(1, Math.round(height * factor));
  const rows = new Float32Array(outW * height * 4);
  const out = new Uint8ClampedArray(outW * outH * 4);
  const horizontal = areaTaps(width, outW);
  resamplePass(
    data,
    rows,
    horizontal,
    height,
    { line: width, sample: 1 },
    { line: outW, sample: 1 },
  );
  const columns = { line: 1, sample: outW };
  resamplePass(rows, out, areaTaps(height, outH), outW, columns, columns);
  return { data: out, width: outW, height: outH };
}
