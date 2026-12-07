import { expect, test } from "vitest";
import { cutMarks, PAPERS, SHEET, sheetLayout } from "./sheet";

test("an A4 sheet of 40 mm codes with captions holds a centred 3 by 4 grid", () => {
  const layout = sheetLayout({ paper: "a4", codeMm: 40, captions: true });
  expect(layout).toMatchObject({ columns: 3, rows: 4, labelWidth: 46, labelHeight: 53 });
  const cells = layout?.cells ?? [];
  expect(cells).toHaveLength(12);
  const last = cells.at(-1);
  expect(cells[0]?.x).toBeCloseTo(PAPERS.a4.width - (last?.x ?? 0) - 46, 6);
  expect(cells[0]?.y).toBeCloseTo(PAPERS.a4.height - (last?.y ?? 0) - 53, 6);
});

test("every label stays inside the page margins, on both papers and any size", () => {
  for (const paper of ["a4", "letter"] as const) {
    for (let codeMm = 15; codeMm <= 80; codeMm += 5) {
      const layout = sheetLayout({ paper, codeMm, captions: codeMm % 2 === 0 });
      if (!layout) throw new Error(`${paper} ${codeMm} mm fits nothing`);
      for (const cell of layout.cells) {
        expect(cell.x).toBeGreaterThanOrEqual(SHEET.marginMm - 1e-9);
        expect(cell.y).toBeGreaterThanOrEqual(SHEET.marginMm - 1e-9);
        expect(cell.x + layout.labelWidth).toBeLessThanOrEqual(
          layout.page.width - SHEET.marginMm + 1e-9,
        );
        expect(cell.y + layout.labelHeight).toBeLessThanOrEqual(
          layout.page.height - SHEET.marginMm + 1e-9,
        );
      }
    }
  }
  expect(sheetLayout({ paper: "letter", codeMm: 300, captions: false })).toBeUndefined();
});

test("cut marks stay in the gap, never on a label", () => {
  const layout = sheetLayout({ paper: "letter", codeMm: 30, captions: false });
  if (!layout) throw new Error("no layout");
  const [cell] = layout.cells;
  if (!cell) throw new Error("no cell");
  const marks = cutMarks(cell, layout);
  expect(marks).toHaveLength(8);
  const inside = (x: number, y: number) =>
    x > cell.x && x < cell.x + layout.labelWidth && y > cell.y && y < cell.y + layout.labelHeight;
  for (const [x1, y1, x2, y2] of marks) {
    expect(inside(x1, y1) || inside(x2, y2)).toBe(false);
    expect(Math.hypot(x2 - x1, y2 - y1)).toBeCloseTo(SHEET.markMm, 6);
  }
});
