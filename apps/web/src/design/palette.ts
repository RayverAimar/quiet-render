import { parseHex, relativeLuminance } from "@quiet-render/check";

interface Pixels {
  readonly data: Uint8ClampedArray;
  readonly width: number;
  readonly height: number;
}

interface Bucket {
  count: number;
  r: number;
  g: number;
  b: number;
}

// Paints must stand out from a light background, so near-white pixels are never suggested.
const MAX_LUMINANCE = 0.6;
const MIN_ALPHA = 128;
const MAX_SAMPLES = 20_000;

function hex({ count, r, g, b }: Bucket): string {
  const value =
    (Math.round(r / count) << 16) | (Math.round(g / count) << 8) | Math.round(b / count);
  return `#${value.toString(16).padStart(6, "0")}`;
}

/** The logo's most common colours that are dark enough to draw a code with, most common first. */
export function paletteOf({ data, width, height }: Pixels, count = 4): string[] {
  const buckets = new Map<number, Bucket>();
  const step = Math.max(1, Math.floor(Math.sqrt((width * height) / MAX_SAMPLES)));
  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      const p = (y * width + x) * 4;
      const [r = 0, g = 0, b = 0, a = 0] = data.subarray(p, p + 4);
      if (a < MIN_ALPHA) continue;
      // 3 bits per channel: close shades count as one colour.
      const key = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5);
      const bucket = buckets.get(key) ?? { count: 0, r: 0, g: 0, b: 0 };
      bucket.count++;
      bucket.r += r;
      bucket.g += g;
      bucket.b += b;
      buckets.set(key, bucket);
    }
  }
  return [...buckets.values()]
    .sort((a, b) => b.count - a.count)
    .map(hex)
    .filter((color) => relativeLuminance(parseHex(color)) <= MAX_LUMINANCE)
    .slice(0, count);
}
