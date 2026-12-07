import type { Paint } from "../design/schema";
import type { Box, IrPaint } from "./ir";

/** Places a design paint over `box`; linear angles follow CSS (0 points up, clockwise). */
export function resolvePaint(paint: Paint, box: Box): IrPaint {
  if (paint.type === "solid") return paint;
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  if (paint.type === "radial") {
    return { type: "radial", cx, cy, r: Math.hypot(box.width, box.height) / 2, stops: paint.stops };
  }
  const radians = (paint.angle * Math.PI) / 180;
  const dx = Math.sin(radians);
  const dy = -Math.cos(radians);
  const half = (Math.abs(box.width * dx) + Math.abs(box.height * dy)) / 2;
  return {
    type: "linear",
    x1: cx - dx * half,
    y1: cy - dy * half,
    x2: cx + dx * half,
    y2: cy + dy * half,
    stops: paint.stops,
  };
}
