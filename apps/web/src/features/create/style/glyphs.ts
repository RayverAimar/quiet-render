import type { EyeFrameShape, EyePupilShape, LogoShape, ModuleShape } from "@quiet-render/render";

function box(x: number, y: number, w: number, h: number, r = 0): string {
  const corner = (dx: number, dy: number) => (r === 0 ? "" : `a${r} ${r} 0 0 1 ${dx} ${dy}`);
  return `M${x + r} ${y}h${w - 2 * r}${corner(r, r)}v${h - 2 * r}${corner(-r, r)}h${2 * r - w}${corner(-r, -r)}v${2 * r - h}${corner(r, -r)}z`;
}

const dot = (cx: number, cy: number, r: number) => box(cx - r, cy - r, 2 * r, 2 * r, r);

const diamond = (cx: number, cy: number, r: number) =>
  `M${cx} ${cy - r}l${r} ${r}l${-r} ${r}l${-r} ${-r}z`;

/** A square with the top-left and bottom-right corners rounded. */
const leaf = (x: number, y: number, s: number, r: number) =>
  `M${x + r} ${y}h${s - r}v${s - r}a${r} ${r} 0 0 1 ${-r} ${r}h${r - s}v${r - s}a${r} ${r} 0 0 1 ${r} ${-r}z`;

// Three modules in an L, the smallest group that shows how a shape joins its neighbours.
const CELLS = [
  [8, 8],
  [16, 8],
  [8, 16],
] as const;
const cells = (draw: (cx: number, cy: number) => string) =>
  CELLS.map(([cx, cy]) => draw(cx, cy)).join("");

/** 24 × 24 pictures of each shape, filled with the even-odd rule. */
export const MODULE_GLYPHS: Readonly<Record<ModuleShape, string>> = {
  square: box(4, 4, 16, 8) + box(4, 12, 8, 8),
  rounded: cells((cx, cy) => box(cx - 3.5, cy - 3.5, 7, 7, 2)),
  dots: cells((cx, cy) => dot(cx, cy, 3.5)),
  diamond: cells((cx, cy) => diamond(cx, cy, 4)),
  vertical: box(4.5, 4.5, 7, 15, 3.5) + box(12.5, 4.5, 7, 7, 3.5),
  horizontal: box(4.5, 4.5, 15, 7, 3.5) + box(4.5, 12.5, 7, 7, 3.5),
  connected: "M8 4h8a4 4 0 0 1 0 8h-4v4a4 4 0 0 1-8 0V8a4 4 0 0 1 4-4z",
};

export const EYE_FRAME_GLYPHS: Readonly<Record<EyeFrameShape, string>> = {
  square: box(3, 3, 18, 18) + box(6, 6, 12, 12),
  rounded: box(3, 3, 18, 18, 5) + box(6, 6, 12, 12, 2.5),
  circle: dot(12, 12, 9) + dot(12, 12, 6),
  leaf: leaf(3, 3, 18, 7) + leaf(6, 6, 12, 4),
  cut: "M3 3h12l6 6v12H3zM6 6h8l4 4v8H6z",
};

export const EYE_PUPIL_GLYPHS: Readonly<Record<EyePupilShape, string>> = {
  square: box(6, 6, 12, 12),
  rounded: box(6, 6, 12, 12, 3.5),
  circle: dot(12, 12, 6),
  leaf: leaf(6, 6, 12, 5),
  diamond: diamond(12, 12, 7),
};

export const LOGO_GLYPHS: Readonly<Record<LogoShape, string>> = {
  square: EYE_PUPIL_GLYPHS.square,
  rounded: EYE_PUPIL_GLYPHS.rounded,
  circle: EYE_PUPIL_GLYPHS.circle,
};
