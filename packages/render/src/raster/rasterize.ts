import { assertPositive } from "../assert";
import type { Ir, IrLogo } from "../layout/ir";
import { paintSampler } from "./color";
import { coverage } from "./coverage";
import { flattenPath, type Transform } from "./flatten";

export interface RgbaImage {
  /** Non-premultiplied RGBA, row-major, like `ImageData`. */
  readonly data: Uint8ClampedArray<ArrayBuffer>;
  readonly width: number;
  readonly height: number;
}

/** 4096 × 4096: the float surface alone takes 256 MB, and a worker must not hang on more. */
export const MAX_RASTER_PIXELS = 4096 * 4096;

export interface RasterOptions {
  readonly pixelsPerModule: number;
  readonly logoBitmap?: RgbaImage;
}

/** Premultiplied float RGBA canvas. */
class Surface {
  readonly pixels: Float32Array;

  constructor(
    readonly width: number,
    readonly height: number,
  ) {
    this.pixels = new Float32Array(width * height * 4);
  }

  /** Source-over with premultiplied source channels. */
  blend(index: number, r: number, g: number, b: number, a: number): void {
    const p = index * 4;
    const keep = 1 - a;
    const px = this.pixels;
    px[p] = r + (px[p] as number) * keep;
    px[p + 1] = g + (px[p + 1] as number) * keep;
    px[p + 2] = b + (px[p + 2] as number) * keep;
    px[p + 3] = a + (px[p + 3] as number) * keep;
  }

  toImage(): RgbaImage {
    const data = new Uint8ClampedArray(this.width * this.height * 4);
    const px = this.pixels;
    for (let p = 0; p < data.length; p += 4) {
      const a = px[p + 3] as number;
      if (a <= 0) continue;
      data[p] = Math.round(((px[p] as number) / a) * 255);
      data[p + 1] = Math.round(((px[p + 1] as number) / a) * 255);
      data[p + 2] = Math.round(((px[p + 2] as number) / a) * 255);
      data[p + 3] = Math.round(a * 255);
    }
    return { data, width: this.width, height: this.height };
  }
}

function assertBitmap(image: RgbaImage): void {
  const { width, height, data } = image;
  const valid =
    Number.isInteger(width) &&
    Number.isInteger(height) &&
    width >= 1 &&
    height >= 1 &&
    data.length === width * height * 4;
  if (!valid) throw new RangeError("logoBitmap must be a non-empty RGBA image of width × height");
}

/** Renders the IR without a canvas, so scan checks can run in workers and Node. */
export function rasterize(ir: Ir, options: RasterOptions): RgbaImage {
  const ppm = options.pixelsPerModule;
  assertPositive("pixelsPerModule", ppm);
  if (options.logoBitmap) assertBitmap(options.logoBitmap);
  const width = Math.max(1, Math.round(ir.viewBox.width * ppm));
  const height = Math.max(1, Math.round(ir.viewBox.height * ppm));
  if (!(width * height <= MAX_RASTER_PIXELS)) {
    throw new RangeError(`The image would exceed ${MAX_RASTER_PIXELS} pixels`);
  }
  const transform: Transform = { scale: ppm, tx: -ir.viewBox.x * ppm, ty: -ir.viewBox.y * ppm };
  const surface = new Surface(width, height);
  const toUser = (px: number) => px / ppm;

  for (const item of ir.items) {
    if (item.kind === "logo") {
      if (options.logoBitmap) drawLogo(surface, item, options.logoBitmap, transform);
      continue;
    }
    const cover = coverage(flattenPath(item.d, transform), width, height);
    const sample = paintSampler(item.paint);
    for (let y = 0; y < height; y++) {
      const uy = toUser(y + 0.5) + ir.viewBox.y;
      for (let x = 0; x < width; x++) {
        const a = cover[y * width + x] as number;
        if (a <= 0) continue;
        const [r, g, b] = sample(toUser(x + 0.5) + ir.viewBox.x, uy);
        surface.blend(y * width + x, r * a, g * a, b * a, a);
      }
    }
  }
  return surface.toImage();
}

function drawLogo(surface: Surface, logo: IrLogo, bitmap: RgbaImage, transform: Transform): void {
  const { width, height } = surface;
  const cover = coverage(flattenPath(logo.clip, transform), width, height);
  const left = logo.box.x * transform.scale + transform.tx;
  const top = logo.box.y * transform.scale + transform.ty;
  const sx = bitmap.width / (logo.box.width * transform.scale);
  const sy = bitmap.height / (logo.box.height * transform.scale);
  const texel = [0, 0, 0, 0];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const clip = cover[y * width + x] as number;
      if (clip <= 0) continue;
      const u = (x + 0.5 - left) * sx;
      const v = (y + 0.5 - top) * sy;
      if (u < 0 || v < 0 || u > bitmap.width || v > bitmap.height) continue;
      sampleBilinear(bitmap, u - 0.5, v - 0.5, texel);
      const a = (texel[3] as number) * clip;
      if (a <= 0) continue;
      surface.blend(
        y * width + x,
        (texel[0] as number) * clip,
        (texel[1] as number) * clip,
        (texel[2] as number) * clip,
        a,
      );
    }
  }
}

/** Bilinear sample with clamped edges, written premultiplied into `out` (0..1). */
function sampleBilinear(image: RgbaImage, u: number, v: number, out: number[]): void {
  const x0 = Math.floor(u);
  const y0 = Math.floor(v);
  const fx = u - x0;
  const fy = v - y0;
  out.fill(0);
  for (const [dx, dy, w] of [
    [0, 0, (1 - fx) * (1 - fy)],
    [1, 0, fx * (1 - fy)],
    [0, 1, (1 - fx) * fy],
    [1, 1, fx * fy],
  ] as const) {
    if (w === 0) continue;
    const x = Math.min(image.width - 1, Math.max(0, x0 + dx));
    const y = Math.min(image.height - 1, Math.max(0, y0 + dy));
    const p = (y * image.width + x) * 4;
    const alpha = (image.data[p + 3] as number) / 255;
    out[0] = (out[0] as number) + ((image.data[p] as number) / 255) * alpha * w;
    out[1] = (out[1] as number) + ((image.data[p + 1] as number) / 255) * alpha * w;
    out[2] = (out[2] as number) + ((image.data[p + 2] as number) / 255) * alpha * w;
    out[3] = (out[3] as number) + alpha * w;
  }
}
