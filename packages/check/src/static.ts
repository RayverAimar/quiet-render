import type { ErrorCorrectionLevel } from "@quiet-render/encoder";
import type { Finding } from "./codes";
import { contrastRatio, relativeLuminance } from "./color";
import { type Rgb, WHITE } from "./image";
import { minPrintSideMm, PRINT_MODEL } from "./print";
import { ceil2, floor2, round2 } from "./round";
import { assertFacts } from "./validate";

export interface LogoFacts {
  /** Worst block's damaged codewords over the render budget's allowance (1 = at budget). */
  readonly usage: number;
  /** Logo side over symbol side. */
  readonly sizeRatio: number;
  /** Largest size ratio that fits the budget, when the renderer computed it. */
  readonly maxSizeRatio?: number;
  /** Largest size ratio whose usage stays under the warning, when the renderer computed it. */
  readonly quietSizeRatio?: number;
}

/** What the design looks like, in plain numbers; no render types. */
export interface DesignFacts {
  /** Dark module paint: one colour, or every gradient stop. */
  readonly foreground: readonly [Rgb, ...Rgb[]];
  /** Eye frame and pupil paints, when they differ from the foreground. */
  readonly eyes?: readonly Rgb[];
  /** `null` for a transparent background, judged as if printed on white. */
  readonly background: Rgb | null;
  readonly quietZone: number;
  readonly moduleScale: number;
  readonly ecl: ErrorCorrectionLevel;
  readonly logo?: LogoFacts;
  /** Printed side in modules: symbol size plus the quiet zone on both sides. */
  readonly totalModules: number;
  readonly printSideMm?: number;
}

export const THRESHOLDS = {
  contrastError: 3,
  contrastWarning: 4.5,
  quietZone: 4,
  moduleScale: 0.75,
  logoWarning: 0.85,
  logoError: 1,
} as const;

export interface StaticMetrics {
  readonly worstContrast: number;
  readonly worstPaint: "foreground" | "eye";
  readonly worstIndex: number;
  readonly inverted: boolean;
  readonly moduleMm?: number;
}

export interface StaticReport {
  readonly findings: readonly Finding[];
  readonly metrics: StaticMetrics;
}

interface Paint {
  readonly kind: "foreground" | "eye";
  readonly index: number;
  readonly color: Rgb;
}

export type ColorFacts = Pick<DesignFacts, "foreground" | "eyes" | "background">;

/** Worst contrast over every paint against the background, and whether any paint is lighter. */
export function worstContrast(facts: ColorFacts): Omit<StaticMetrics, "moduleMm"> {
  const background = facts.background ?? WHITE;
  const backgroundLuminance = relativeLuminance(background);
  const paints: Paint[] = [
    ...facts.foreground.map((color, index) => ({ kind: "foreground" as const, index, color })),
    ...(facts.eyes ?? []).map((color, index) => ({ kind: "eye" as const, index, color })),
  ];
  let worst = { contrast: 21, paint: "foreground" as Paint["kind"], index: 0 };
  let inverted = false;
  for (const paint of paints) {
    const ratio = contrastRatio(paint.color, background);
    if (ratio < worst.contrast) worst = { contrast: ratio, paint: paint.kind, index: paint.index };
    if (relativeLuminance(paint.color) > backgroundLuminance) inverted = true;
  }
  return {
    worstContrast: worst.contrast,
    worstPaint: worst.paint,
    worstIndex: worst.index,
    inverted,
  };
}

/** `requiredModuleMm` comes from the print estimate; the print floor is used without one. */
export function checkStatic(
  facts: DesignFacts,
  requiredModuleMm: number = PRINT_MODEL.minModuleMm,
): StaticReport {
  assertFacts(facts);
  const findings: Finding[] = [];
  const contrast = worstContrast(facts);
  const pair = {
    ratio: round2(contrast.worstContrast),
    paint: contrast.worstPaint,
    index: contrast.worstIndex,
  };
  if (contrast.worstContrast < THRESHOLDS.contrastError) {
    findings.push({
      code: "contrast_too_low",
      severity: "error",
      params: { ...pair, min: THRESHOLDS.contrastError },
    });
  } else if (contrast.worstContrast < THRESHOLDS.contrastWarning) {
    findings.push({
      code: "contrast_borderline",
      severity: "warning",
      params: { ...pair, min: THRESHOLDS.contrastWarning },
    });
  }
  if (contrast.inverted)
    findings.push({ code: "inverted_polarity", severity: "warning", params: {} });
  if (facts.background === null) {
    findings.push({ code: "transparent_background", severity: "info", params: {} });
  }
  if (facts.quietZone < THRESHOLDS.quietZone) {
    findings.push({
      code: "quiet_zone_small",
      severity: "warning",
      params: { modules: facts.quietZone, min: THRESHOLDS.quietZone },
    });
  }
  if (facts.moduleScale < THRESHOLDS.moduleScale) {
    findings.push({
      code: "module_scale_small",
      severity: "warning",
      params: { scale: round2(facts.moduleScale), min: THRESHOLDS.moduleScale },
    });
  }
  if (facts.logo) {
    const usage = round2(facts.logo.usage);
    if (facts.logo.usage > THRESHOLDS.logoError) {
      findings.push({ code: "logo_over_budget", severity: "error", params: { usage } });
    } else if (facts.logo.usage >= THRESHOLDS.logoWarning) {
      findings.push({ code: "logo_near_budget", severity: "warning", params: { usage } });
    }
  }
  let moduleMm: number | undefined;
  if (facts.printSideMm !== undefined) {
    moduleMm = facts.printSideMm / facts.totalModules;
    const minSideMm = minPrintSideMm(facts.totalModules, requiredModuleMm);
    if (moduleMm < requiredModuleMm && facts.printSideMm < minSideMm) {
      findings.push({
        code: "print_module_small",
        severity: "warning",
        params: {
          moduleMm: floor2(moduleMm),
          minModuleMm: ceil2(requiredModuleMm),
          minSideCm: minSideMm / 10,
        },
      });
    }
  }
  return {
    findings,
    metrics: moduleMm === undefined ? contrast : { ...contrast, moduleMm: round2(moduleMm) },
  };
}
