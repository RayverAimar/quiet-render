import type { GradientStop } from "../design/schema";
import type { IrPaint } from "../layout/ir";

export type Rgb = readonly [number, number, number];

/** `#rrggbb` to channels in 0..1. */
export function parseHex(hex: string): Rgb {
  const value = Number.parseInt(hex.slice(1), 16);
  return [((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
}

interface ParsedStop {
  readonly offset: number;
  readonly rgb: Rgb;
}

function colorAt(stops: readonly ParsedStop[], t: number): Rgb {
  const first = stops[0] as ParsedStop;
  if (t <= first.offset) return first.rgb;
  for (let i = 1; i < stops.length; i++) {
    const b = stops[i] as ParsedStop;
    if (t > b.offset) continue;
    const a = stops[i - 1] as ParsedStop;
    const span = b.offset - a.offset;
    const k = span > 0 ? (t - a.offset) / span : 1;
    return [
      a.rgb[0] + (b.rgb[0] - a.rgb[0]) * k,
      a.rgb[1] + (b.rgb[1] - a.rgb[1]) * k,
      a.rgb[2] + (b.rgb[2] - a.rgb[2]) * k,
    ];
  }
  return (stops[stops.length - 1] as ParsedStop).rgb;
}

const parseStops = (stops: readonly GradientStop[]) =>
  stops.map((stop) => ({ offset: stop.offset, rgb: parseHex(stop.color) }));

/** The colour of a paint at a point in viewBox units, interpolated in sRGB like SVG and canvas. */
export function paintSampler(paint: IrPaint): (x: number, y: number) => Rgb {
  if (paint.type === "solid") {
    const rgb = parseHex(paint.color);
    return () => rgb;
  }
  const stops = parseStops(paint.stops);
  if (paint.type === "radial") {
    return (x, y) => colorAt(stops, Math.hypot(x - paint.cx, y - paint.cy) / paint.r);
  }
  const dx = paint.x2 - paint.x1;
  const dy = paint.y2 - paint.y1;
  const length2 = dx * dx + dy * dy || 1;
  return (x, y) => colorAt(stops, ((x - paint.x1) * dx + (y - paint.y1) * dy) / length2);
}
