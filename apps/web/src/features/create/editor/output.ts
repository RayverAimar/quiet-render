import type { Purpose } from "@quiet-render/render";
import { storedFields } from "../../../lib/store";

/** How big the exported file is: in pixels for screens, or in centimetres for print. */
export interface OutputSettings {
  readonly unit: "px" | "cm";
  /** Image width in pixels. */
  readonly px: number;
  /** Image width on paper. */
  readonly cm: number;
  readonly dpi: number;
  /** Blank margin around the code on a PDF page. */
  readonly marginMm: number;
}

export const OUTPUT_LIMITS = {
  px: { min: 128, max: 4096 },
  cm: { min: 1, max: 100 },
  dpi: { min: 72, max: 1200 },
  marginMm: { min: 0, max: 50 },
} as const;

export const DEFAULT_OUTPUT: OutputSettings = {
  unit: "px",
  px: 1024,
  cm: 5,
  dpi: 300,
  marginMm: 5,
};

const MM_PER_INCH = 25.4;

function clamp(value: unknown, { min, max }: { min: number; max: number }, fallback: number) {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.min(max, Math.max(min, value))
    : fallback;
}

/** Stored settings are untrusted: anything out of range falls back or is clamped. */
export function parseOutput(stored: unknown): OutputSettings {
  const raw = storedFields<keyof OutputSettings>(stored);
  return {
    unit: raw.unit === "cm" ? "cm" : "px",
    px: Math.round(clamp(raw.px, OUTPUT_LIMITS.px, DEFAULT_OUTPUT.px)),
    cm: clamp(raw.cm, OUTPUT_LIMITS.cm, DEFAULT_OUTPUT.cm),
    dpi: Math.round(clamp(raw.dpi, OUTPUT_LIMITS.dpi, DEFAULT_OUTPUT.dpi)),
    marginMm: clamp(raw.marginMm, OUTPUT_LIMITS.marginMm, DEFAULT_OUTPUT.marginMm),
  };
}

export function widthMm(output: OutputSettings): number {
  return output.unit === "cm" ? output.cm * 10 : (output.px / output.dpi) * MM_PER_INCH;
}

export interface PixelSize {
  readonly width: number;
  /** Pixels per inch that make `width` pixels measure exactly the chosen width on paper. */
  readonly dpi: number;
}

/** A print size too large for one canvas keeps its physical size at a lower density. */
export function pixelSize(output: OutputSettings): PixelSize {
  if (output.unit === "px") return { width: output.px, dpi: output.dpi };
  const inches = (output.cm * 10) / MM_PER_INCH;
  const width = Math.min(OUTPUT_LIMITS.px.max, Math.round(inches * output.dpi));
  return { width, dpi: width / inches };
}

/** The density a print size really gets when the pixel cap lowers it, or `undefined`. */
export function cappedDpi(output: OutputSettings): number | undefined {
  if (output.unit !== "cm") return undefined;
  const inches = (output.cm * 10) / MM_PER_INCH;
  if (Math.round(inches * output.dpi) <= OUTPUT_LIMITS.px.max) return undefined;
  return Math.floor(OUTPUT_LIMITS.px.max / inches);
}

/** A size in centimetres says the code goes on paper, which calls for stronger error correction. */
export function purposeOf(output: OutputSettings): Purpose {
  return output.unit === "cm" ? "print" : "screen";
}

/** Under this many pixels per module a file stops decoding; the lab suite's small cases start here. */
const MIN_FILE_PPM = 3;
const SHARP_PPM = 8;

/** The same output with enough pixels per module to decode, or `undefined` if it has them already. */
export function sharperOutput(
  output: OutputSettings,
  widthModules: number,
): OutputSettings | undefined {
  if (pixelSize(output).width / widthModules >= MIN_FILE_PPM) return undefined;
  const px = Math.min(OUTPUT_LIMITS.px.max, Math.ceil(widthModules * SHARP_PPM));
  if (output.unit === "px") return { ...output, px };
  const inches = (output.cm * 10) / MM_PER_INCH;
  return { ...output, dpi: Math.min(OUTPUT_LIMITS.dpi.max, Math.ceil(px / inches)) };
}
