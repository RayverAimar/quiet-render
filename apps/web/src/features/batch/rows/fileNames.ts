import { fileStem } from "../../create/export/fileName";

/**
 * One unique name per row: the stem of its name cell, or its row number padded to sort well.
 * Repeats get `-2`, `-3`… in row order.
 */
export function fileNames(
  cells: readonly (string | undefined)[],
  rowNumbers: readonly number[],
  extension: string,
): string[] {
  const width = String(Math.max(0, ...rowNumbers)).length;
  const taken = new Set<string>();
  return cells.map((cell, n) => {
    const fallback = `qr-${String(rowNumbers[n] ?? n + 1).padStart(width, "0")}`;
    const stem = fileStem(cell ?? "", fallback);
    let name = `${stem}.${extension}`;
    for (let copy = 2; taken.has(name); copy++) name = `${stem}-${copy}.${extension}`;
    taken.add(name);
    return name;
  });
}
