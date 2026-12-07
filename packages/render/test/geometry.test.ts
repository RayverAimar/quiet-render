import fc from "fast-check";
import { describe, expect, test } from "vitest";
import { circle, emitContour, rect, reverseContour } from "../src/geometry/contour";
import { styleOutline, traceCells } from "../src/geometry/outline";
import { PathBuilder } from "../src/geometry/path-builder";
import { parsePath } from "../src/geometry/path-parse";
import { SEED } from "./arbitraries";

const pathOf = (build: (path: PathBuilder) => void) => {
  const path = new PathBuilder();
  build(path);
  return path.toString();
};

describe("PathBuilder", () => {
  test("writes compact relative commands", () => {
    const d = pathOf((p) => emitContour(p, rect(1, 2, 3, 4)));
    expect(d).toBe("M1 2h3v4h-3z");
  });

  test("arcs and negative numbers need no separators beyond the minimum", () => {
    expect(pathOf((p) => emitContour(p, circle(1, 1, 0.5)))).toBe(
      "M0.5 1a0.5 0.5 0 0 1 1 0a0.5 0.5 0 0 1 -1 0z",
    );
  });

  test("rounding never drifts along a long path", () => {
    fc.assert(
      fc.property(
        fc.array(fc.double({ min: -50, max: 50, noNaN: true }), { minLength: 2, maxLength: 200 }),
        (values) => {
          const d = pathOf((p) => {
            p.moveTo(0, 0);
            for (let i = 0; i + 1 < values.length; i += 2)
              p.lineTo(values[i] as number, values[i + 1] as number);
          });
          const last = parsePath(d).at(-1);
          const n = values.length - (values.length % 2);
          if (n === 0 || !last || last.type === "Z") return;
          if (last.type !== "L" && last.type !== "M") return;
          expect(last.x).toBeCloseTo(Math.round((values[n - 2] as number) * 1000) / 1000, 9);
          expect(last.y).toBeCloseTo(Math.round((values[n - 1] as number) * 1000) / 1000, 9);
        },
      ),
      { seed: SEED },
    );
  });

  test("reversing a contour keeps its points and flips its arcs", () => {
    const d = pathOf((p) => emitContour(p, reverseContour(circle(1, 1, 0.5))));
    expect(d).toBe("M0.5 1a0.5 0.5 0 0 0 1 0a0.5 0.5 0 0 0 -1 0z");
  });
});

describe("parsePath", () => {
  test("resolves relative commands to absolute ones", () => {
    expect(parsePath("M1 2h3v4l-1 1q1 1 2 2a1 1 0 0 1 2 0zm1 1")).toEqual([
      { type: "M", x: 1, y: 2 },
      { type: "L", x: 4, y: 2 },
      { type: "L", x: 4, y: 6 },
      { type: "L", x: 3, y: 7 },
      { type: "Q", x1: 4, y1: 8, x: 5, y: 9 },
      { type: "A", rx: 1, ry: 1, rotation: 0, largeArc: false, sweep: true, x: 7, y: 9 },
      { type: "Z" },
      { type: "M", x: 2, y: 3 },
    ]);
  });

  test("treats extra pairs after a move as lines", () => {
    expect(parsePath("m1 1 2 0")).toEqual([
      { type: "M", x: 1, y: 1 },
      { type: "L", x: 3, y: 1 },
    ]);
  });

  test("rejects what it cannot read", () => {
    expect(() => parsePath("M1 2C1 2 3 4 5 6")).toThrow(SyntaxError);
    expect(() => parsePath("M1")).toThrow(SyntaxError);
  });
});

const grid = (rows: string[]) => (x: number, y: number) => rows[y]?.[x] === "#";

describe("traceCells", () => {
  test("merges a block into one rectangle", () => {
    expect(traceCells(3, grid(["##.", "##.", "..."]))).toEqual([
      [
        { x: 0, y: 0 },
        { x: 2, y: 0 },
        { x: 2, y: 2 },
        { x: 0, y: 2 },
      ],
    ]);
  });

  test("traces a hole in the opposite direction", () => {
    const [outer, hole] = traceCells(3, grid(["###", "#.#", "###"]));
    expect(outer).toHaveLength(4);
    expect(hole).toEqual([
      { x: 1, y: 1 },
      { x: 1, y: 2 },
      { x: 2, y: 2 },
      { x: 2, y: 1 },
    ]);
  });

  test("keeps cells that only touch at a corner apart", () => {
    expect(traceCells(2, grid(["#.", ".#"]))).toHaveLength(2);
  });

  test("encloses exactly the filled area", () => {
    const cells = fc.array(fc.boolean(), { minLength: 36, maxLength: 36 });
    fc.assert(
      fc.property(cells, (filled) => {
        const polygons = traceCells(6, (x, y) => filled[y * 6 + x] === true);
        let area = 0;
        for (const polygon of polygons) {
          for (let i = 0; i < polygon.length; i++) {
            const a = polygon[i] as { x: number; y: number };
            const b = polygon[(i + 1) % polygon.length] as { x: number; y: number };
            area += a.x * b.y - b.x * a.y;
          }
        }
        expect(area / 2).toBe(filled.filter(Boolean).length);
      }),
      { seed: SEED },
    );
  });
});

describe("styleOutline", () => {
  test("an isolated module with full rounding is a circle", () => {
    const [square] = traceCells(1, () => true);
    const d = pathOf((p) =>
      emitContour(
        p,
        styleOutline(square ?? [], { inset: 0.1, convexRadius: 0.4, concaveRadius: 0.25 }),
      ),
    );
    expect(d).toBe(
      "M0.1 0.5a0.4 0.4 0 0 1 0.4-0.4a0.4 0.4 0 0 1 0.4 0.4a0.4 0.4 0 0 1 -0.4 0.4a0.4 0.4 0 0 1 -0.4-0.4z",
    );
  });
});
