import type { RgbaImage } from "../image";
import { cloneImage } from "../image";

// ITU-T T.81 Annex K luminance table; applied to R, G and B alike since QR art is mostly neutral.
const LUMA_TABLE = [
  16, 11, 10, 16, 24, 40, 51, 61, 12, 12, 14, 19, 26, 58, 60, 55, 14, 13, 16, 24, 40, 57, 69, 56,
  14, 17, 22, 29, 51, 87, 80, 62, 18, 22, 37, 56, 68, 109, 103, 77, 24, 35, 55, 64, 81, 104, 113,
  92, 49, 64, 78, 87, 103, 121, 120, 101, 72, 92, 95, 98, 112, 100, 103, 99,
];

const COS = new Float32Array(64);
for (let x = 0; x < 8; x++) {
  for (let u = 0; u < 8; u++) {
    const c = u === 0 ? Math.SQRT1_2 : 1;
    COS[x * 8 + u] = 0.5 * c * Math.cos(((2 * x + 1) * u * Math.PI) / 16);
  }
}

/** IJG quality scaling (1–100). */
function quantTable(quality: number): Float32Array {
  const q = Math.min(100, Math.max(1, quality));
  const scale = q < 50 ? 5000 / q : 200 - 2 * q;
  return Float32Array.from(LUMA_TABLE, (v) => Math.max(1, Math.floor((v * scale + 50) / 100)));
}

/** Separable 8-point DCT (or its inverse) over rows then columns, in place. */
function transform(block: Float32Array, scratch: Float32Array, inverse: boolean): void {
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < 8; i++) {
      for (let k = 0; k < 8; k++) {
        let sum = 0;
        for (let n = 0; n < 8; n++) {
          const value = pass === 0 ? (block[i * 8 + n] ?? 0) : (block[n * 8 + i] ?? 0);
          sum += value * (inverse ? (COS[k * 8 + n] ?? 0) : (COS[n * 8 + k] ?? 0));
        }
        scratch[pass === 0 ? i * 8 + k : k * 8 + i] = sum;
      }
    }
    block.set(scratch);
  }
}

/** JPEG-like loss: 8×8 DCT, quantization at `quality`, inverse DCT. */
export function jpegQuantize(image: RgbaImage, quality: number): RgbaImage {
  const out = cloneImage(image);
  const { width, height } = out;
  const d = out.data;
  const table = quantTable(quality);
  const block = new Float32Array(64);
  const scratch = new Float32Array(64);
  for (let by = 0; by < height; by += 8) {
    for (let bx = 0; bx < width; bx += 8) {
      for (let c = 0; c < 3; c++) {
        for (let y = 0; y < 8; y++) {
          const sy = Math.min(height - 1, by + y);
          for (let x = 0; x < 8; x++) {
            const sx = Math.min(width - 1, bx + x);
            block[y * 8 + x] = (d[(sy * width + sx) * 4 + c] ?? 0) - 128;
          }
        }
        transform(block, scratch, false);
        for (let i = 0; i < 64; i++) {
          const q = table[i] ?? 1;
          block[i] = Math.round((block[i] ?? 0) / q) * q;
        }
        transform(block, scratch, true);
        for (let y = 0; y < 8 && by + y < height; y++) {
          for (let x = 0; x < 8 && bx + x < width; x++) {
            d[((by + y) * width + bx + x) * 4 + c] = (block[y * 8 + x] ?? 0) + 128;
          }
        }
      }
    }
  }
  return out;
}
