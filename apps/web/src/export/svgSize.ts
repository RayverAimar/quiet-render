const ROOT_SIZE = /^(<svg\b[^>]*?) width="[^"]*" height="[^"]*"/;

function mm(value: number): string {
  return `${Number(value.toFixed(2))}mm`;
}

/** Writes the printed size on the root, so vector tools place the file at its real size. */
export function withPrintSize(svg: string, widthMm: number, heightMm: number): string {
  if (!ROOT_SIZE.test(svg)) throw new Error("The SVG has no size on its root");
  return svg.replace(ROOT_SIZE, `$1 width="${mm(widthMm)}" height="${mm(heightMm)}"`);
}
