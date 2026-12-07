import type { GradientStop, Paint } from "@quiet-render/render";

export type PaintType = Paint["type"];

export const MIN_STOPS = 2;
export const MAX_STOPS = 4;
const DEFAULT_ANGLE = 135;
const SECOND_COLOR = "#1a4fd6";

export function paintColors(paint: Paint): string[] {
  return paint.type === "solid" ? [paint.color] : paint.stops.map((stop) => stop.color);
}

/** Stops spread evenly from 0 to 1, in the order given. */
function spread(colors: readonly string[]): GradientStop[] {
  return colors.map((color, index) => ({
    offset: Math.round((index / (colors.length - 1)) * 1000) / 1000,
    color,
  }));
}

/** The same colours as another kind of paint; a solid paint grows a second colour. */
export function asPaintType(paint: Paint, type: PaintType): Paint {
  if (paint.type === type) return paint;
  const colors = paintColors(paint);
  const first = colors[0] ?? "#000000";
  if (type === "solid") return { type, color: first };
  const stops = spread(colors.length >= MIN_STOPS ? colors : [first, SECOND_COLOR]);
  if (type === "radial") return { type, stops };
  return { type, angle: paint.type === "linear" ? paint.angle : DEFAULT_ANGLE, stops };
}

type Gradient = Exclude<Paint, { type: "solid" }>;

function withColors(paint: Gradient, colors: readonly string[]): Gradient {
  return { ...paint, stops: spread(colors) };
}

export function setStopColor(paint: Gradient, index: number, color: string): Gradient {
  return withColors(
    paint,
    paintColors(paint).map((current, i) => (i === index ? color : current)),
  );
}

export function addStop(paint: Gradient): Gradient {
  const colors = paintColors(paint);
  if (colors.length >= MAX_STOPS) return paint;
  return withColors(paint, [...colors, colors.at(-1) ?? SECOND_COLOR]);
}

export function removeStop(paint: Gradient, index: number): Gradient {
  const colors = paintColors(paint);
  if (colors.length <= MIN_STOPS) return paint;
  return withColors(
    paint,
    colors.filter((_, i) => i !== index),
  );
}
