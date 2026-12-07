import type { CheckReport, RgbaImage } from "@quiet-render/check";
import type { ErrorCorrectionLevel, MaskPattern } from "@quiet-render/encoder";
import type { Design, Purpose } from "@quiet-render/render";

/** The image a design's logo refers to; without it the logo area stays empty. */
export interface LogoImage {
  /** A base64 `data:image/png` URI. */
  readonly uri: string;
  /** Width over height. */
  readonly aspect: number;
}

export interface QrSource {
  /** The payload to encode, already built by a payloads codec. */
  readonly text: string;
  readonly design: Design;
  readonly purpose: Purpose;
  readonly logo?: LogoImage;
}

export interface QrRequest extends QrSource {
  /** Width in px written into the SVG; omit for a scalable one. */
  readonly size?: number;
}

interface LogoRoom {
  /** Largest size ratio the error correction budget allows; 0 when no logo fits. */
  readonly maxRatio: number;
  readonly alignmentCovered: boolean;
}

export interface QrInfo {
  readonly version: number;
  /** Modules per side, without the quiet zone. */
  readonly modules: number;
  readonly ecl: ErrorCorrectionLevel;
  readonly mask: MaskPattern;
  /** Width over height of the rendered image, frame included. */
  readonly aspect: number;
  /** Width of the rendered image in modules, frame included. */
  readonly widthModules: number;
  /** Side of the symbol with its quiet zone, in modules. */
  readonly symbolModules: number;
  readonly logoRoom: LogoRoom;
}

/** The payload does not fit in a version 40 symbol at this error correction level. */
export interface TooLong {
  readonly ok: false;
  readonly reason: "too_long";
}

export type QrResult = { readonly ok: true; readonly svg: string; readonly info: QrInfo } | TooLong;

export interface CheckRequest extends QrSource {
  /** Side the symbol and its quiet zone will be printed at; adds the print-size finding. */
  readonly printSideMm?: number;
  /** The exported raster to judge, instead of one drawn here. */
  readonly image?: RgbaImage;
  /** Width in px the file will be exported at; a coarser file is drawn at its own resolution. */
  readonly width?: number;
}

export interface CheckProgressUpdate {
  readonly completed: number;
  readonly total: number;
}

export type CheckResult = { readonly ok: true; readonly report: CheckReport } | TooLong;
