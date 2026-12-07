import { ceilInteger } from "./round";

/**
 * Camera model for the smallest printed size. Every constant lives here so printed test sheets
 * can calibrate it later.
 *
 * A phone at `scanDistanceMm` sees a strip of paper `2·d·tan(fov/2)` wide and the scanner
 * analyses it at `analysisWidthPx`: that gives camera pixels per printed millimetre. The lab
 * ladder finds the fewest pixels per module the design still decodes at; dividing gives the
 * module size, scaled by `safetyFactor` and never below the print floor `minModuleMm` (the usual
 * 0.4–0.5 mm guidance). Constants: 25 cm is the middle of the 20–30 cm reading range, 66° the
 * horizontal field of a typical main camera, 1280 px the frame width scanner libraries analyse.
 */
export const PRINT_MODEL = {
  scanDistanceMm: 250,
  horizontalFovDeg: 66,
  analysisWidthPx: 1280,
  safetyFactor: 1.25,
  minModuleMm: 0.4,
} as const;

export type PrintModel = { readonly [K in keyof typeof PRINT_MODEL]: number };

export interface PrintEstimate {
  readonly minPixelsPerModule: number;
  /** Unrounded, so a print at exactly `minSideCm` meets it. */
  readonly moduleMm: number;
  readonly minSideCm: number;
  readonly limitedBy: "camera" | "print_floor";
}

export function cameraPixelsPerMm(model: PrintModel = PRINT_MODEL): number {
  const halfFov = (model.horizontalFovDeg * Math.PI) / 360;
  return model.analysisWidthPx / (2 * model.scanDistanceMm * Math.tan(halfFov));
}

/** Printed side rounded up to the millimetre. */
export function minPrintSideMm(totalModules: number, moduleMm: number): number {
  return ceilInteger(totalModules * moduleMm);
}

/** Skipped: the ladder did not run. Unknown: no rung decoded. */
export type PrintResult =
  | { readonly status: "skipped" }
  | { readonly status: "unknown" }
  | { readonly status: "estimated"; readonly estimate: PrintEstimate };

/** `totalModules` counts the quiet zone on both sides: it is the printed side in modules. */
export function estimatePrintSize(
  totalModules: number,
  minPixelsPerModule: number,
  model: PrintModel = PRINT_MODEL,
): PrintEstimate {
  const cameraMm = (minPixelsPerModule / cameraPixelsPerMm(model)) * model.safetyFactor;
  const moduleMm = Math.max(cameraMm, model.minModuleMm);
  return {
    minPixelsPerModule,
    moduleMm,
    minSideCm: minPrintSideMm(totalModules, moduleMm) / 10,
    limitedBy: cameraMm >= model.minModuleMm ? "camera" : "print_floor",
  };
}
