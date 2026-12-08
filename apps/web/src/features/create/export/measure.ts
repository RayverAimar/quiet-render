import { mmToPx, type OutputSettings, widthForCodeSide, widthMm } from "../../../design/output";
import type { QrInfo } from "../../../engine/protocol";
import type { ExportFormat } from "./produce";

type Modules = Pick<QrInfo, "widthModules" | "symbolModules">;

interface Box {
  readonly width: number;
  readonly height: number;
}

/** What a file measures on paper, in millimetres. */
interface Measures {
  /** The symbol with its quiet zone: the part a scanner needs big enough. */
  readonly code: number;
  /** The whole image, frame and caption included. */
  readonly sticker: Box;
  /** A PDF page: the sticker plus its margin. */
  readonly page: Box | undefined;
  readonly framed: boolean;
}

/** The side of the code itself, quiet zone included, at this output. */
export function codeSideMm(output: OutputSettings, info: Modules): number {
  return (widthMm(output) * info.symbolModules) / info.widthModules;
}

export function measures(
  output: OutputSettings,
  info: Modules & Pick<QrInfo, "aspect">,
  format: ExportFormat,
): Measures {
  const width = widthMm(output);
  const sticker = { width, height: width / info.aspect };
  const margin = 2 * output.marginMm;
  return {
    code: codeSideMm(output, info),
    sticker,
    page:
      format === "pdf"
        ? { width: sticker.width + margin, height: sticker.height + margin }
        : undefined,
    framed: info.widthModules !== info.symbolModules || info.aspect !== 1,
  };
}

/** The output width that gives the code a side of `codeMm`, in the unit the output is set in. */
export function widthForCode(codeMm: number, output: OutputSettings, info: Modules): number {
  const mm = widthForCodeSide(codeMm, info);
  return output.unit === "px" ? Math.ceil(mmToPx(mm, output.dpi)) : mm / 10;
}

/** Millimetres in the output's unit: pixels at its DPI, or centimetres to the millimetre. */
export function inUnit(mm: number, output: OutputSettings): number {
  return output.unit === "px" ? Math.round(mmToPx(mm, output.dpi)) : Math.round(mm) / 10;
}
