import type { FrameStyle } from "../design/schema";
import {
  type Contour,
  contourPath,
  type Point,
  rect,
  reverseContour,
  roundedRect,
  type Segment,
} from "../geometry/contour";
import type { Box } from "./ir";

/** Proportions of the side of the symbol plus its quiet zone. */
const STROKE = 0.04;
const BANNER = 0.2;
const CORNER = 2.5;
const NOTCH = 0.2;

export interface FrameLayout {
  readonly viewBox: Box;
  /** Frame outline, empty for no frame. */
  readonly d: string;
  /** Where the caption goes, when the style has room for one. */
  readonly textBox?: Box;
  /** The frame's outer edge, which the background follows so no corner shows outside it. */
  readonly outline?: Contour;
}

interface FrameMetrics {
  readonly stroke: number;
  readonly banner: number;
  readonly radius: number;
}

/** `inner` is the symbol plus its quiet zone; the frame never draws inside it. */
export function frameLayout(style: FrameStyle, inner: Box): FrameLayout {
  if (style === "none") return { viewBox: inner, d: "" };
  // Whole modules keep the symbol on the pixel grid at any integer scale.
  const stroke = Math.max(1, Math.round(inner.width * STROKE));
  const metrics = {
    stroke,
    banner: Math.max(3, Math.round(inner.width * BANNER)),
    radius: stroke * CORNER,
  };
  switch (style) {
    case "border":
      return border(inner, metrics, 0);
    case "rounded-border":
      return border(inner, metrics, metrics.radius);
    case "banner-top":
    case "banner-bottom":
      return banner(inner, metrics, style === "banner-top");
    case "ticket":
      return ticket(inner, metrics);
  }
}

/** `inner` grown by the stroke on every side, plus `top` and `bottom` extra above and below. */
function padded(inner: Box, stroke: number, top: number, bottom: number): Box {
  return {
    x: inner.x - stroke,
    y: inner.y - stroke - top,
    width: inner.width + 2 * stroke,
    height: inner.height + 2 * stroke + top + bottom,
  };
}

/** A plain rectangular hole keeps every pixel of the quiet zone and the finders untouched. */
function hole(inner: Box): Contour {
  return reverseContour(rect(inner.x, inner.y, inner.width, inner.height));
}

function card(box: Box, radius: number): Contour {
  return roundedRect(box.x, box.y, box.width, box.height, radius);
}

function border(inner: Box, { stroke }: FrameMetrics, radius: number): FrameLayout {
  const outer = padded(inner, stroke, 0, 0);
  const outline = card(outer, radius);
  return { viewBox: outer, d: contourPath([outline, hole(inner)]), outline };
}

function banner(inner: Box, metrics: FrameMetrics, top: boolean): FrameLayout {
  const { stroke, banner: height, radius } = metrics;
  const outer = padded(inner, stroke, top ? height - stroke : 0, top ? 0 : height - stroke);
  const textBox = {
    x: inner.x,
    y: top ? outer.y : inner.y + inner.height,
    width: inner.width,
    height,
  };
  const outline = card(outer, radius);
  return { viewBox: outer, d: contourPath([outline, hole(inner)]), textBox, outline };
}

function ticket(inner: Box, metrics: FrameMetrics): FrameLayout {
  const { stroke, banner: height, radius } = metrics;
  const outer = padded(inner, stroke, 0, height);
  const junction = inner.y + inner.height + stroke;
  const notch = height * NOTCH;
  const outline = ticketCard(outer, radius, junction, notch);
  const d = contourPath([outline, hole(inner), ...perforation(outer, junction, notch, stroke)]);
  return {
    viewBox: outer,
    d,
    textBox: { x: inner.x, y: junction, width: inner.width, height },
    outline,
  };
}

/** A rounded card with a semicircular bite on each side at `junction`. */
function ticketCard(box: Box, r: number, junction: number, notch: number): Contour {
  const left = box.x;
  const right = box.x + box.width;
  const top = box.y;
  const bottom = box.y + box.height;
  const line = (x: number, y: number): Segment => ({ kind: "line", to: { x, y } });
  const arc = (x: number, y: number, radius: number, sweep: boolean): Segment => ({
    kind: "arc",
    to: { x, y },
    r: radius,
    sweep,
  });
  const start: Point = { x: left + r, y: top };
  return {
    start,
    segments: [
      line(right - r, top),
      arc(right, top + r, r, true),
      line(right, junction - notch),
      arc(right, junction + notch, notch, false),
      line(right, bottom - r),
      arc(right - r, bottom, r, true),
      line(left + r, bottom),
      arc(left, bottom - r, r, true),
      line(left, junction + notch),
      arc(left, junction - notch, notch, false),
      line(left, top + r),
      arc(start.x, start.y, r, true),
    ],
  };
}

/** Tear-line dashes cut out of the card between the notches. */
function perforation(box: Box, junction: number, notch: number, stroke: number): Contour[] {
  const dash = stroke;
  const gap = stroke * 0.75;
  const thickness = stroke * 0.35;
  const from = box.x + notch + gap;
  const span = box.width - 2 * (notch + gap);
  const count = Math.max(0, Math.floor((span + gap) / (dash + gap)));
  const offset = from + (span - (count * (dash + gap) - gap)) / 2;
  return Array.from({ length: count }, (_, i) =>
    reverseContour(rect(offset + i * (dash + gap), junction - thickness / 2, dash, thickness)),
  );
}
