import { PathBuilder } from "./path-builder";

export interface Point {
  readonly x: number;
  readonly y: number;
}

export type Segment =
  | { readonly kind: "line"; readonly to: Point }
  | { readonly kind: "quad"; readonly to: Point; readonly control: Point }
  | { readonly kind: "arc"; readonly to: Point; readonly r: number; readonly sweep: boolean };

/** A closed outline. Shapes are clockwise on screen (y down); holes are reversed. */
export interface Contour {
  readonly start: Point;
  readonly segments: readonly Segment[];
}

/** Per-corner values in the order top-left, top-right, bottom-right, bottom-left. */
export type Corners<T> = readonly [T, T, T, T];
export type CornerRadii = Corners<number>;

export const uniform = <T>(value: T): Corners<T> => [value, value, value, value];

export function mapCorners<T, U>(
  corners: Corners<T>,
  map: (value: T, index: number) => U,
): Corners<U> {
  return [map(corners[0], 0), map(corners[1], 1), map(corners[2], 2), map(corners[3], 3)];
}

/** A rounded corner of radius `size`, or a straight cut whose legs are `size` long. */
export interface CornerStyle {
  readonly cut: boolean;
  readonly size: number;
}

export function emitContour(path: PathBuilder, contour: Contour): void {
  path.moveTo(contour.start.x, contour.start.y);
  const last = contour.segments.length - 1;
  for (const [i, segment] of contour.segments.entries()) {
    if (segment.kind === "line") {
      const closes = i === last && samePoint(segment.to, contour.start);
      if (!closes) path.lineTo(segment.to.x, segment.to.y);
    } else if (segment.kind === "quad") {
      path.quadTo(segment.control.x, segment.control.y, segment.to.x, segment.to.y);
    } else path.arcTo(segment.r, segment.sweep, segment.to.x, segment.to.y);
  }
  path.close();
}

export function contourPath(contours: Iterable<Contour>): string {
  const path = new PathBuilder();
  for (const contour of contours) emitContour(path, contour);
  return path.toString();
}

function samePoint(a: Point, b: Point): boolean {
  return Math.abs(a.x - b.x) < 1e-9 && Math.abs(a.y - b.y) < 1e-9;
}

export function reverseContour(contour: Contour): Contour {
  const points = [contour.start, ...contour.segments.map((segment) => segment.to)];
  const segments: Segment[] = [];
  for (let i = contour.segments.length - 1; i >= 0; i--) {
    const segment = contour.segments[i] as Segment;
    const to = points[i] as Point;
    segments.push(
      segment.kind === "arc" ? { ...segment, to, sweep: !segment.sweep } : { ...segment, to },
    );
  }
  return { start: points[points.length - 1] as Point, segments };
}

export function polygon(points: readonly Point[]): Contour {
  const [start, ...rest] = points;
  if (!start) throw new RangeError("A polygon needs at least one point");
  return { start, segments: rest.map((to) => ({ kind: "line", to })) };
}

export function rect(x: number, y: number, w: number, h: number): Contour {
  return roundedRect(x, y, w, h, 0);
}

export function roundedRect(
  x: number,
  y: number,
  w: number,
  h: number,
  radii: number | CornerRadii,
): Contour {
  const corners = typeof radii === "number" ? uniform(radii) : radii;
  return cornerRect(
    x,
    y,
    w,
    h,
    mapCorners(corners, (size) => ({ cut: false, size })),
  );
}

export function cornerRect(
  x: number,
  y: number,
  w: number,
  h: number,
  corners: Corners<CornerStyle>,
): Contour {
  const limit = Math.min(w, h) / 2;
  const [tl, tr, br, bl] = mapCorners(corners, (corner) => ({
    cut: corner.cut,
    size: Math.max(0, Math.min(corner.size, limit)),
  }));
  const segments: Segment[] = [];
  const corner = (style: CornerStyle, to: Point) => {
    if (style.size === 0) return;
    segments.push(
      style.cut ? { kind: "line", to } : { kind: "arc", to, r: style.size, sweep: true },
    );
  };
  segments.push({ kind: "line", to: { x: x + w - tr.size, y } });
  corner(tr, { x: x + w, y: y + tr.size });
  segments.push({ kind: "line", to: { x: x + w, y: y + h - br.size } });
  corner(br, { x: x + w - br.size, y: y + h });
  segments.push({ kind: "line", to: { x: x + bl.size, y: y + h } });
  corner(bl, { x, y: y + h - bl.size });
  segments.push({ kind: "line", to: { x, y: y + tl.size } });
  corner(tl, { x: x + tl.size, y });
  return { start: { x: x + tl.size, y }, segments };
}

export function circle(cx: number, cy: number, r: number): Contour {
  const start = { x: cx - r, y: cy };
  return {
    start,
    segments: [
      { kind: "arc", to: { x: cx + r, y: cy }, r, sweep: true },
      { kind: "arc", to: start, r, sweep: true },
    ],
  };
}

export function diamond(cx: number, cy: number, half: number): Contour {
  return polygon([
    { x: cx, y: cy - half },
    { x: cx + half, y: cy },
    { x: cx, y: cy + half },
    { x: cx - half, y: cy },
  ]);
}

/** Outer shape plus a hole: the hole is reversed so a nonzero fill leaves it empty. */
export function ring(outer: Contour, inner: Contour): Contour[] {
  return [outer, reverseContour(inner)];
}
