export interface PdfLayout {
  readonly widthMm: number;
  readonly heightMm: number;
  /** Blank margin on every side of the page. */
  readonly marginMm: number;
}

/** A one-page vector PDF with the code at its exact size, centred by the margins. */
export async function svgToPdf(svg: string, layout: PdfLayout): Promise<Blob> {
  const [{ jsPDF }, { svg2pdf }] = await Promise.all([import("jspdf"), import("svg2pdf.js")]);
  const { widthMm, heightMm, marginMm } = layout;
  const page = [widthMm + 2 * marginMm, heightMm + 2 * marginMm] as const;
  const pdf = new jsPDF({
    unit: "mm",
    format: [...page],
    // jsPDF swaps the sides of a page whose orientation disagrees with its format.
    orientation: page[0] > page[1] ? "landscape" : "portrait",
    compress: true,
  });
  // Parsed into its own inert document: the markup never joins the page's DOM.
  const { documentElement } = new DOMParser().parseFromString(svg, "image/svg+xml");
  await svg2pdf(documentElement, pdf, {
    x: marginMm,
    y: marginMm,
    width: widthMm,
    height: heightMm,
  });
  return pdf.output("blob");
}
