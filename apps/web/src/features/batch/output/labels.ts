import type { Design, Purpose } from "@quiet-render/render";
import { engine } from "../../../engine/clients";
import type { LogoImage } from "../../../engine/protocol";
import { drawCaption, loadCaptionFonts, registerCaptionFonts } from "./fonts/captions";
import { cutMarks, SHEET, type SheetLayout } from "./sheet";
import { uniformDesign } from "./uniform";

interface Label {
  readonly number: number;
  readonly payload: string;
  readonly caption: string;
}

export interface LabelsRequest {
  readonly labels: readonly Label[];
  readonly layout: SheetLayout;
  readonly codeMm: number;
  readonly design: Design;
  readonly purpose: Purpose;
  readonly logo: LogoImage | undefined;
}

export interface LabelsResult {
  readonly pdf: Blob;
  readonly skipped: readonly number[];
}

const CAPTION_PT = 9;
const MARK_GRAY = 140;

/** A vector PDF with one label per row: the code fitted in its square, the caption under it. */
export async function labelsPdf(
  request: LabelsRequest,
  signal: AbortSignal,
  onProgress: (completed: number, total: number) => void,
): Promise<LabelsResult> {
  const [{ jsPDF }, { svg2pdf }, fonts] = await Promise.all([
    import("jspdf"),
    import("svg2pdf.js"),
    request.labels.some((label) => label.caption !== "") ? loadCaptionFonts() : [],
  ]);
  const { labels, layout, codeMm, purpose, logo } = request;
  const design = uniformDesign(
    labels.map((label) => label.payload),
    request.design,
    purpose,
  );
  const { page, cells } = layout;
  const pdf = new jsPDF({ unit: "mm", format: [page.width, page.height], compress: true });
  registerCaptionFonts(pdf, fonts);
  pdf.setFontSize(CAPTION_PT);
  pdf.setLineWidth(0.15);
  pdf.setDrawColor(MARK_GRAY);
  const skipped: number[] = [];
  let slot = 0;

  for (const [n, label] of labels.entries()) {
    signal.throwIfAborted();
    const rendered = await engine.call(
      { text: label.payload, design, purpose, ...(logo && { logo }) },
      { signal },
    );
    if (!rendered.ok) {
      skipped.push(label.number);
      continue;
    }
    if (slot === cells.length) {
      pdf.addPage([page.width, page.height]);
      slot = 0;
    }
    const cell = cells[slot++] as (typeof cells)[number];
    const { aspect } = rendered.info;
    const width = aspect >= 1 ? codeMm : codeMm * aspect;
    const height = width / aspect;
    const { documentElement } = new DOMParser().parseFromString(rendered.svg, "image/svg+xml");
    await svg2pdf(documentElement, pdf, {
      x: cell.x + SHEET.paddingMm + (codeMm - width) / 2,
      y: cell.y + SHEET.paddingMm + (codeMm - height) / 2,
      width,
      height,
    });
    if (label.caption) {
      const baseline = cell.y + SHEET.paddingMm + codeMm + 4.5;
      drawCaption(
        pdf,
        fonts,
        label.caption,
        cell.x + layout.labelWidth / 2,
        baseline,
        layout.labelWidth - 2,
      );
    }
    for (const [x1, y1, x2, y2] of cutMarks(cell, layout)) pdf.line(x1, y1, x2, y2);
    onProgress(n + 1, labels.length);
  }
  return { pdf: pdf.output("blob"), skipped };
}
