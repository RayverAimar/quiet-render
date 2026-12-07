export type Paper = "a4" | "letter";

export const PAPERS: Readonly<Record<Paper, { readonly width: number; readonly height: number }>> =
  {
    a4: { width: 210, height: 297 },
    letter: { width: 215.9, height: 279.4 },
  };

export const SHEET = {
  marginMm: 10,
  /** Room between labels for the cut marks. */
  gapMm: 6,
  paddingMm: 3,
  captionMm: 7,
  markMm: 2.5,
} as const;

export interface SheetOptions {
  readonly paper: Paper;
  /** Side of the square each code is fitted into. */
  readonly codeMm: number;
  readonly captions: boolean;
}

export interface Cell {
  readonly x: number;
  readonly y: number;
}

export interface SheetLayout {
  readonly page: { readonly width: number; readonly height: number };
  readonly labelWidth: number;
  readonly labelHeight: number;
  readonly columns: number;
  readonly rows: number;
  /** Top-left corner of every label on a page, row by row. */
  readonly cells: readonly Cell[];
}

function fit(available: number, size: number): number {
  return Math.floor((available + SHEET.gapMm) / (size + SHEET.gapMm));
}

/** A centred grid of labels; `undefined` when not even one fits the page. */
export function sheetLayout({ paper, codeMm, captions }: SheetOptions): SheetLayout | undefined {
  const page = PAPERS[paper];
  const labelWidth = codeMm + 2 * SHEET.paddingMm;
  const labelHeight = codeMm + 2 * SHEET.paddingMm + (captions ? SHEET.captionMm : 0);
  const columns = fit(page.width - 2 * SHEET.marginMm, labelWidth);
  const rows = fit(page.height - 2 * SHEET.marginMm, labelHeight);
  if (columns < 1 || rows < 1) return undefined;
  const left = (page.width - (columns * (labelWidth + SHEET.gapMm) - SHEET.gapMm)) / 2;
  const top = (page.height - (rows * (labelHeight + SHEET.gapMm) - SHEET.gapMm)) / 2;
  const cells: Cell[] = [];
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      cells.push({
        x: left + column * (labelWidth + SHEET.gapMm),
        y: top + row * (labelHeight + SHEET.gapMm),
      });
    }
  }
  return { page, labelWidth, labelHeight, columns, rows, cells };
}

export type Segment = readonly [x1: number, y1: number, x2: number, y2: number];

/** Short lines in the gaps that continue each label's edges, so a guillotine can follow them. */
export function cutMarks(cell: Cell, layout: SheetLayout): Segment[] {
  const { labelWidth: w, labelHeight: h } = layout;
  const m = SHEET.markMm;
  const gap = (SHEET.gapMm - 2 * m) / 2;
  const segments: Segment[] = [];
  for (const x of [cell.x, cell.x + w]) {
    segments.push([x, cell.y - gap - m, x, cell.y - gap]);
    segments.push([x, cell.y + h + gap, x, cell.y + h + gap + m]);
  }
  for (const y of [cell.y, cell.y + h]) {
    segments.push([cell.x - gap - m, y, cell.x - gap, y]);
    segments.push([cell.x + w + gap, y, cell.x + w + gap + m, y]);
  }
  return segments;
}
