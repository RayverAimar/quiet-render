import type { Contour, Point, Segment } from "./contour";

const DX = [1, 0, -1, 0] as const;
const DY = [0, 1, 0, -1] as const;

/**
 * Traces the boundary of the filled cells of a `size`×`size` grid into rectilinear polygons:
 * outer boundaries clockwise on screen, holes counter-clockwise, one vertex per corner. Cells
 * that only touch diagonally stay separate polygons.
 */
export function traceCells(size: number, filled: (x: number, y: number) => boolean): Point[][] {
  const stride = size + 1;
  const out = new Uint8Array(stride * stride);
  const mark = (vertex: number, dir: number) => {
    out[vertex] = (out[vertex] as number) | (1 << dir);
  };
  const at = (x: number, y: number) => x >= 0 && y >= 0 && x < size && y < size && filled(x, y);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!at(x, y)) continue;
      if (!at(x, y - 1)) mark(y * stride + x, 0);
      if (!at(x + 1, y)) mark(y * stride + x + 1, 1);
      if (!at(x, y + 1)) mark((y + 1) * stride + x + 1, 2);
      if (!at(x - 1, y)) mark((y + 1) * stride + x, 3);
    }
  }

  const polygons: Point[][] = [];
  for (let start = 0; start < out.length; start++) {
    while (out[start] !== 0) polygons.push(traceLoop(out, stride, start));
  }
  return polygons;
}

function traceLoop(out: Uint8Array, stride: number, start: number): Point[] {
  const steps: { vertex: number; dir: number }[] = [];
  const first = out[start] as number;
  const startDir = Math.log2(first & -first);
  let vertex = start;
  let dir = startDir;
  for (;;) {
    out[vertex] = (out[vertex] as number) & ~(1 << dir);
    steps.push({ vertex, dir });
    vertex += (DY[dir] as number) * stride + (DX[dir] as number);
    const edges = (out[vertex] as number) | (vertex === start ? 1 << startDir : 0);
    // Turning right first keeps diagonal neighbours in separate loops.
    const next = [1, 0, 3].map((turn) => (dir + turn) % 4).find((d) => edges & (1 << d));
    if (next === undefined || (vertex === start && next === startDir)) break;
    dir = next;
  }

  const corners: Point[] = [];
  for (const [i, step] of steps.entries()) {
    const previous = steps[(i + steps.length - 1) % steps.length] as { dir: number };
    if (previous.dir !== step.dir) {
      corners.push({ x: step.vertex % stride, y: Math.floor(step.vertex / stride) });
    }
  }
  return corners;
}

export interface OutlineStyle {
  /** Distance each edge moves inward. */
  readonly inset: number;
  readonly convexRadius: number;
  readonly concaveRadius: number;
}

/** Insets and rounds a rectilinear polygon; concave corners get a fillet, which reads as liquid. */
export function styleOutline(polygon: readonly Point[], style: OutlineStyle): Contour {
  const n = polygon.length;
  const corners = polygon.map((vertex, i) => {
    const prev = polygon[(i + n - 1) % n] as Point;
    const next = polygon[(i + 1) % n] as Point;
    const dIn = unit(prev, vertex);
    const dOut = unit(vertex, next);
    const convex = dIn.x * dOut.y - dIn.y * dOut.x > 0;
    const at = {
      x: vertex.x + style.inset * (-dIn.y - dOut.y),
      y: vertex.y + style.inset * (dIn.x + dOut.x),
    };
    const r = convex ? style.convexRadius : style.concaveRadius;
    return {
      r,
      convex,
      before: { x: at.x - dIn.x * r, y: at.y - dIn.y * r },
      after: { x: at.x + dOut.x * r, y: at.y + dOut.y * r },
    };
  });
  const segments: Segment[] = [];
  for (const corner of corners) {
    segments.push({ kind: "line", to: corner.before });
    if (corner.r > 0) {
      segments.push({ kind: "arc", to: corner.after, r: corner.r, sweep: corner.convex });
    }
  }
  return { start: (corners[n - 1] as (typeof corners)[number]).after, segments };
}

function unit(from: Point, to: Point): Point {
  return { x: Math.sign(to.x - from.x), y: Math.sign(to.y - from.y) };
}
