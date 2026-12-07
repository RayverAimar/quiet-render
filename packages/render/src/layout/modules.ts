import { ModuleKind, type QrCode } from "@quiet-render/encoder";
import type { ModuleShape } from "../design/schema";
import { type Contour, circle, contourPath, diamond, rect, roundedRect } from "../geometry/contour";
import { type OutlineStyle, styleOutline, traceCells } from "../geometry/outline";

/** Timing, format and version modules never shrink below this, so they stay legible. */
export const FUNCTION_MIN_SCALE = 0.85;
const ROUNDED_RADIUS = 0.3;
const LIQUID_CONCAVE_RADIUS = 0.25;

type CellTest = (x: number, y: number) => boolean;

/** What the module strategies need to know about the symbol. */
interface ModuleGrid {
  readonly size: number;
  /** Drawn with the module style: excludes alignment patterns, which are drawn on their own. */
  readonly drawn: CellTest;
  readonly isFunction: CellTest;
  readonly scale: number;
}

const scaleOf = (grid: ModuleGrid, x: number, y: number) =>
  grid.isFunction(x, y) ? Math.max(grid.scale, FUNCTION_MIN_SCALE) : grid.scale;

/**
 * Alignment patterns are drawn full size as one merged ring and centre: shrunken or split
 * modules there let scanners lock onto a look-alike cluster of data modules instead.
 */
function alignmentPatterns(qr: QrCode, draw: Uint8Array, shape: ModuleShape): Contour[] {
  const { size } = qr;
  const isAlignment = (x: number, y: number) =>
    draw[y * size + x] === 1 && qr.kinds[y * size + x] === ModuleKind.Alignment;
  const convexRadius = shape === "square" ? 0 : 0.5;
  return traceCells(size, isAlignment).map((polygon) =>
    styleOutline(polygon, { inset: 0, convexRadius, concaveRadius: 0 }),
  );
}

function liquid(scale: number): OutlineStyle {
  const inset = (1 - scale) / 2;
  return { inset, convexRadius: 0.5 - inset, concaveRadius: LIQUID_CONCAVE_RADIUS };
}

/** Merged outlines of neighbouring modules: plain squares, or liquid for `connected`. */
function tracedModules(grid: ModuleGrid, connected: boolean): Contour[] {
  const style = connected ? liquid(grid.scale) : { inset: 0, convexRadius: 0, concaveRadius: 0 };
  const contours = traceCells(grid.size, grid.drawn).map((p) => styleOutline(p, style));
  if (!connected || grid.scale >= FUNCTION_MIN_SCALE) return contours;
  // The nonzero fill unions these with the thinner merged outline.
  const functions = (x: number, y: number) => grid.drawn(x, y) && grid.isFunction(x, y);
  const floor = liquid(FUNCTION_MIN_SCALE);
  for (const polygon of traceCells(grid.size, functions)) {
    contours.push(styleOutline(polygon, floor));
  }
  return contours;
}

interface ModuleRun {
  readonly line: number;
  readonly start: number;
  readonly end: number;
  /** The largest module scale in the run, so its function modules keep their minimum. */
  readonly scale: number;
}

/** Maximal runs of drawn modules along each column (vertical) or row. */
function moduleRuns(grid: ModuleGrid, vertical: boolean): ModuleRun[] {
  const runs: ModuleRun[] = [];
  const cell = (line: number, along: number) =>
    vertical ? ([line, along] as const) : ([along, line] as const);
  for (let line = 0; line < grid.size; line++) {
    let along = 0;
    while (along < grid.size) {
      if (!grid.drawn(...cell(line, along))) {
        along++;
        continue;
      }
      const start = along;
      let scale = grid.scale;
      for (; along < grid.size && grid.drawn(...cell(line, along)); along++) {
        scale = Math.max(scale, scaleOf(grid, ...cell(line, along)));
      }
      runs.push({ line, start, end: along, scale });
    }
  }
  return runs;
}

function runModules(grid: ModuleGrid, vertical: boolean): Contour[] {
  return moduleRuns(grid, vertical).map(({ line, start, end, scale }) => {
    const margin = (1 - scale) / 2;
    const length = end - start - 2 * margin;
    return vertical
      ? roundedRect(line + margin, start + margin, scale, length, scale / 2)
      : roundedRect(start + margin, line + margin, length, scale, scale / 2);
  });
}

function cellModule(shape: ModuleShape, x: number, y: number, s: number): Contour {
  const at = (1 - s) / 2;
  switch (shape) {
    case "dots":
      return circle(x + 0.5, y + 0.5, s / 2);
    case "diamond":
      return diamond(x + 0.5, y + 0.5, s / 2);
    case "rounded":
      return roundedRect(x + at, y + at, s, s, s * ROUNDED_RADIUS);
    default:
      return rect(x + at, y + at, s, s);
  }
}

function cellModules(grid: ModuleGrid, shape: ModuleShape): Contour[] {
  const contours: Contour[] = [];
  for (let y = 0; y < grid.size; y++) {
    for (let x = 0; x < grid.size; x++) {
      if (grid.drawn(x, y)) contours.push(cellModule(shape, x, y, scaleOf(grid, x, y)));
    }
  }
  return contours;
}

function styledModules(grid: ModuleGrid, shape: ModuleShape): Contour[] {
  if (shape === "connected") return tracedModules(grid, true);
  if (shape === "square" && grid.scale === 1) return tracedModules(grid, false);
  if (shape === "vertical" || shape === "horizontal") {
    return runModules(grid, shape === "vertical");
  }
  return cellModules(grid, shape);
}

export function modulesPath(
  qr: QrCode,
  draw: Uint8Array,
  shape: ModuleShape,
  scale: number,
): string {
  const { size } = qr;
  const grid: ModuleGrid = {
    size,
    drawn: (x, y) => draw[y * size + x] === 1 && qr.kinds[y * size + x] !== ModuleKind.Alignment,
    isFunction: (x, y) => qr.kinds[y * size + x] !== ModuleKind.Data,
    scale,
  };
  return contourPath([...alignmentPatterns(qr, draw, shape), ...styledModules(grid, shape)]);
}
