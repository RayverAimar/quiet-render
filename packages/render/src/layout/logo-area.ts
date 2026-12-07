import type { Logo, LogoShape } from "../design/schema";
import { type Contour, circle, rect, roundedRect } from "../geometry/contour";
import type { Box } from "./ir";

/** Corner radius of a rounded logo as a share of its side. */
const ROUNDED_RADIUS = 0.25;
const EPSILON = 1e-6;

export type LogoGeometry = Pick<Logo, "sizeRatio" | "padding" | "shape">;

export interface LogoArea {
  readonly shape: LogoShape;
  /** Where the image goes. */
  readonly inner: Box;
  /** The inner box grown by the padding: every module it touches is covered. */
  readonly outer: Box;
  readonly padding: number;
}

export function logoArea(size: number, logo: LogoGeometry): LogoArea {
  const side = logo.sizeRatio * size;
  const at = (size - side) / 2;
  const grown = side + 2 * logo.padding;
  return {
    shape: logo.shape,
    inner: { x: at, y: at, width: side, height: side },
    outer: { x: at - logo.padding, y: at - logo.padding, width: grown, height: grown },
    padding: logo.padding,
  };
}

function radiusOf(area: LogoArea, part: "inner" | "outer"): number {
  if (area.shape === "circle") return area[part].width / 2;
  if (area.shape === "square") return 0;
  const inner = area.inner.width * ROUNDED_RADIUS;
  return part === "inner" ? inner : inner + area.padding;
}

export function logoClip(area: LogoArea): Contour {
  const { x, y, width } = area.inner;
  const r = radiusOf(area, "inner");
  if (area.shape === "circle") return circle(x + r, y + r, r);
  if (r === 0) return rect(x, y, width, width);
  return roundedRect(x, y, width, width, r);
}

/** Row-major mask of the modules whose cell overlaps the padded logo shape (1 = covered). */
export function coveredModules(size: number, area: LogoArea): Uint8Array {
  const covered = new Uint8Array(size * size);
  const { outer } = area;
  const r = radiusOf(area, "outer");
  const half = outer.width / 2 - r;
  const cx = outer.x + outer.width / 2;
  const cy = outer.y + outer.height / 2;
  const overlaps = (cell: number, from: number) =>
    Math.min(cell + 1, from + outer.width) - Math.max(cell, from) > EPSILON;
  for (let y = 0; y < size; y++) {
    const gy = Math.max(0, Math.abs(y + 0.5 - cy) - 0.5 - half);
    for (let x = 0; x < size; x++) {
      const gx = Math.max(0, Math.abs(x + 0.5 - cx) - 0.5 - half);
      const hit =
        r === 0 ? overlaps(x, outer.x) && overlaps(y, outer.y) : Math.hypot(gx, gy) < r - EPSILON;
      if (hit) covered[y * size + x] = 1;
    }
  }
  return covered;
}

/** The largest box of the given aspect ratio (width / height) centred in `box`. */
export function fitContain(box: Box, aspect: number): Box {
  const width = aspect >= 1 ? box.width : box.width * aspect;
  const height = aspect >= 1 ? box.height / aspect : box.height;
  return {
    x: box.x + (box.width - width) / 2,
    y: box.y + (box.height - height) / 2,
    width,
    height,
  };
}
