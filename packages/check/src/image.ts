export interface RgbaImage {
  readonly data: Uint8ClampedArray<ArrayBuffer>;
  readonly width: number;
  readonly height: number;
}

export interface Rgb {
  readonly r: number;
  readonly g: number;
  readonly b: number;
}

export const WHITE: Rgb = { r: 255, g: 255, b: 255 };

export function createImage(width: number, height: number, fill: Rgb = WHITE): RgbaImage {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let p = 0; p < data.length; p += 4) {
    data[p] = fill.r;
    data[p + 1] = fill.g;
    data[p + 2] = fill.b;
    data[p + 3] = 255;
  }
  return { data, width, height };
}

export function cloneImage(image: RgbaImage): RgbaImage {
  return { data: image.data.slice(), width: image.width, height: image.height };
}

// Decoders read RGB and ignore alpha, so an unflattened transparent pixel reads as black.
export function flattenAlpha(image: RgbaImage, backdrop: Rgb = WHITE): RgbaImage {
  const out = cloneImage(image);
  const d = out.data;
  for (let p = 0; p < d.length; p += 4) {
    const a = (d[p + 3] ?? 255) / 255;
    if (a === 1) continue;
    d[p] = (d[p] ?? 0) * a + backdrop.r * (1 - a);
    d[p + 1] = (d[p + 1] ?? 0) * a + backdrop.g * (1 - a);
    d[p + 2] = (d[p + 2] ?? 0) * a + backdrop.b * (1 - a);
    d[p + 3] = 255;
  }
  return out;
}

export function pad(image: RgbaImage, margin: number, fill: Rgb): RgbaImage {
  const width = image.width + 2 * margin;
  const height = image.height + 2 * margin;
  const out = createImage(width, height, fill);
  for (let y = 0; y < image.height; y++) {
    const from = y * image.width * 4;
    out.data.set(
      image.data.subarray(from, from + image.width * 4),
      ((y + margin) * width + margin) * 4,
    );
  }
  return out;
}

/** Grows the image by `margin` pixels on every side, repeating its edge pixels outwards. */
export function extendEdges(image: RgbaImage, margin: number): RgbaImage {
  const width = image.width + 2 * margin;
  const height = image.height + 2 * margin;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    const row = Math.min(image.height - 1, Math.max(0, y - margin)) * image.width;
    for (let x = 0; x < width; x++) {
      const from = (row + Math.min(image.width - 1, Math.max(0, x - margin))) * 4;
      data.set(image.data.subarray(from, from + 4), (y * width + x) * 4);
    }
  }
  return { data, width, height };
}

/** Per-pixel transform of the colour channels; alpha is left as is. */
export function mapChannels(
  image: RgbaImage,
  f: (value: number, pixel: number) => number,
): RgbaImage {
  const out = cloneImage(image);
  const d = out.data;
  for (let p = 0, i = 0; p < d.length; p += 4, i++) {
    d[p] = f(d[p] ?? 0, i);
    d[p + 1] = f(d[p + 1] ?? 0, i);
    d[p + 2] = f(d[p + 2] ?? 0, i);
  }
  return out;
}
