import { type Ir, toSvg } from "@quiet-render/render";
import { withPrintSize } from "../../create/export/svgSize";
import type { ZipRequest } from "./protocol";

type SvgFileRequest = Pick<ZipRequest, "design" | "purpose" | "logo" | "widthPx" | "widthMm">;

/** One batch SVG, sized like the single export: in millimetres for print, in pixels otherwise. */
export function svgFile(ir: Ir, request: SvgFileRequest, idPrefix: string): string {
  const { design, logo, purpose, widthPx, widthMm } = request;
  const svg = toSvg(ir, {
    idPrefix,
    size: widthPx,
    ...(design.logo && logo && { logos: { [design.logo.assetId]: logo.uri } }),
  });
  if (purpose !== "print") return svg;
  const { width, height } = ir.viewBox;
  return withPrintSize(svg, widthMm, (widthMm * height) / width);
}
