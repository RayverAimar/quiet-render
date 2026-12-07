import type { RgbaImage } from "../image";

function gaussianKernel(sigma: number): Float32Array {
  const radius = Math.max(1, Math.ceil(3 * sigma));
  const kernel = new Float32Array(2 * radius + 1);
  let sum = 0;
  for (let i = -radius; i <= radius; i++) {
    const w = Math.exp(-(i * i) / (2 * sigma * sigma));
    kernel[i + radius] = w;
    sum += w;
  }
  for (let i = 0; i < kernel.length; i++) kernel[i] = (kernel[i] ?? 0) / sum;
  return kernel;
}

function convolve(
  src: ArrayLike<number>,
  dst: { [i: number]: number },
  width: number,
  height: number,
  kernel: Float32Array,
  horizontal: boolean,
): void {
  const radius = (kernel.length - 1) / 2;
  const limit = horizontal ? width : height;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const at = horizontal ? x : y;
      let r = 0;
      let g = 0;
      let b = 0;
      for (let k = -radius; k <= radius; k++) {
        const t = Math.min(limit - 1, Math.max(0, at + k));
        const p = (horizontal ? y * width + t : t * width + x) * 4;
        const w = kernel[k + radius] ?? 0;
        r += (src[p] ?? 0) * w;
        g += (src[p + 1] ?? 0) * w;
        b += (src[p + 2] ?? 0) * w;
      }
      const q = (y * width + x) * 4;
      dst[q] = r;
      dst[q + 1] = g;
      dst[q + 2] = b;
      dst[q + 3] = src[q + 3] ?? 255;
    }
  }
}

/** Separable Gaussian blur; `sigma` in pixels, edges clamped. */
export function gaussianBlur(image: RgbaImage, sigma: number): RgbaImage {
  if (sigma <= 0) return image;
  const { width, height } = image;
  const kernel = gaussianKernel(sigma);
  const tmp = new Float32Array(image.data.length);
  const out = new Uint8ClampedArray(image.data.length);
  convolve(image.data, tmp, width, height, kernel, true);
  convolve(tmp, out, width, height, kernel, false);
  return { data: out, width, height };
}
