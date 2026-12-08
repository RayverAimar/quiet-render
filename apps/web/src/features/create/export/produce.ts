import type { CheckReport } from "@quiet-render/check";
import type { Design } from "@quiet-render/render";
import { type OutputSettings, pixelSize, purposeOf, widthMm } from "../../../design/output";
import { type ExportGate, exportGate } from "../../../design/verdict";
import { checker, engine } from "../../../engine/clients";
import type { LogoImage } from "../../../engine/protocol";
import { fileStem, sizeSuffix } from "../../../export/fileName";
import { rasterizeSvg } from "../../../export/raster";
import { withPrintSize } from "../../../export/svgSize";
import { codeSideMm } from "./measure";
import { svgToPdf } from "./pdf";

export type ExportFormat = "png" | "svg" | "pdf";

export interface ExportSource {
  readonly text: string;
  /** What the file is named after. */
  readonly title: string;
  readonly design: Design;
  readonly output: OutputSettings;
  readonly logo: LogoImage | undefined;
}

export interface ExportedFile {
  readonly blob: Blob;
  readonly name: string;
}

/** The exported file did not pass the scan check; `report` says why and how to fix it. */
export class ExportGateError extends Error {
  readonly gate: Exclude<ExportGate, "open">;
  readonly report: CheckReport;

  constructor(gate: Exclude<ExportGate, "open">, report: CheckReport) {
    super(`Export gate: ${gate}`);
    this.name = "ExportGateError";
    this.gate = gate;
    this.report = report;
  }
}

/**
 * Renders the file and scan-checks its exact pixels (for SVG and PDF, the vector drawn at the
 * export size). `override` lets a red file through; nothing lets a mismatch through.
 */
export async function produce(
  format: ExportFormat,
  source: ExportSource,
  override: boolean,
): Promise<ExportedFile> {
  const { text, design, output, logo } = source;
  const purpose = purposeOf(output);
  const request = { text, design, purpose, ...(logo && { logo }) };
  const { width, dpi } = pixelSize(output);
  const rendered = await engine.call({ ...request, size: width });
  if (!rendered.ok) throw new Error("The content does not fit in a QR code");
  const { svg, info } = rendered;
  const raster = await rasterizeSvg(svg, width, info.aspect);
  const mm = widthMm(output);
  const checked = await checker.call({
    ...request,
    image: raster.image,
    printSideMm: codeSideMm(output, info),
  });
  if (!checked.ok) throw new Error("The content does not fit in a QR code");
  const gate = exportGate(checked.report.verdict);
  if (gate === "blocked" || (gate === "confirm" && !override)) {
    throw new ExportGateError(gate, checked.report);
  }

  const name = `${fileStem(source.title)}-${sizeSuffix(output)}.${format}`;
  if (format === "svg") {
    const file = purpose === "print" ? withPrintSize(svg, mm, mm / info.aspect) : svg;
    return { blob: new Blob([file], { type: "image/svg+xml" }), name };
  }
  if (format === "png") return { blob: await raster.toPng(dpi), name };
  const blob = await svgToPdf(svg, {
    widthMm: mm,
    heightMm: mm / info.aspect,
    marginMm: output.marginMm,
  });
  return { blob, name };
}
