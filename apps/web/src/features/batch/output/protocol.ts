import type { Design, Purpose } from "@quiet-render/render";
import type { LogoImage } from "../../../engine/protocol";

export type ZipFormat = "png" | "svg";

export interface ZipFile {
  readonly number: number;
  readonly payload: string;
  /** Path inside the archive, unique. */
  readonly name: string;
}

export interface ZipRequest {
  readonly files: readonly ZipFile[];
  readonly design: Design;
  readonly purpose: Purpose;
  readonly logo?: LogoImage;
  readonly format: ZipFormat;
  readonly widthPx: number;
  readonly dpi: number;
  /** Printed width, written on each SVG's root when the purpose is print. */
  readonly widthMm: number;
}

export interface ZipProgress {
  readonly completed: number;
  readonly total: number;
}

export interface ZipResult {
  readonly zip: Uint8Array<ArrayBuffer>;
  /** Row numbers that did not fit in a code after all. */
  readonly skipped: readonly number[];
}
