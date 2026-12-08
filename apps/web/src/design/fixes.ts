import { contrastRatio, type Fix, parseHex, relativeLuminance } from "@quiet-render/check";
import { type Design, MIN_LOGO_RATIO, type Paint } from "@quiet-render/render";
import type { QrInfo } from "../engine/protocol";
import { mix } from "../lib/contrast";
import { clamp, mmToPx, OUTPUT_LIMITS, type OutputSettings, widthForCodeSide } from "./output";

/** Everything an edit can change and an undo can bring back. */
export interface Editable {
  readonly design: Design;
  readonly output: OutputSettings;
}

const WHITE = "#ffffff";
const BLACK = "#000000";
const STEPS = 20;

function backdrop(design: Design): string {
  return design.background.type === "solid" ? design.background.color : WHITE;
}

/** The colour moved away from the background just far enough to reach the ratio. */
function withContrast(color: string, background: string, minRatio: number): string {
  if (contrastRatio(parseHex(color), parseHex(background)) >= minRatio) return color;
  const target =
    relativeLuminance(parseHex(background)) >= relativeLuminance(parseHex(color)) ? BLACK : WHITE;
  for (let step = 1; step <= STEPS; step++) {
    const candidate = mix(color, target, step / STEPS);
    if (contrastRatio(parseHex(candidate), parseHex(background)) >= minRatio) return candidate;
  }
  return target;
}

function mapColors(paint: Paint, change: (color: string) => string): Paint {
  if (paint.type === "solid") return { ...paint, color: change(paint.color) };
  return { ...paint, stops: paint.stops.map((stop) => ({ ...stop, color: change(stop.color) })) };
}

function colorsOf(paint: Paint): string[] {
  return paint.type === "solid" ? [paint.color] : paint.stops.map((stop) => stop.color);
}

function mapPaints(design: Design, change: (color: string) => string): Design {
  const { framePaint, pupilPaint, ...eyes } = design.eyes;
  return {
    ...design,
    foreground: mapColors(design.foreground, change),
    eyes: {
      ...eyes,
      ...(framePaint && { framePaint: mapColors(framePaint, change) }),
      ...(pupilPaint && { pupilPaint: mapColors(pupilPaint, change) }),
    },
  };
}

export function increaseContrast(design: Design, minRatio: number): Design {
  const background = backdrop(design);
  return mapPaints(design, (color) => withContrast(color, background, minRatio));
}

/** Swaps the roles: the old background colour draws the code on the lightest old paint. */
function darkOnLight(design: Design): Design {
  const background = backdrop(design);
  const paints = [design.foreground, design.eyes.framePaint, design.eyes.pupilPaint].flatMap(
    (paint) => (paint ? colorsOf(paint) : []),
  );
  const lightest = paints.reduce(
    (a, b) => (relativeLuminance(parseHex(b)) > relativeLuminance(parseHex(a)) ? b : a),
    background,
  );
  if (lightest === background) return design;
  const { framePaint: _frame, pupilPaint: _pupil, ...eyes } = design.eyes;
  return {
    ...design,
    foreground: { type: "solid", color: background },
    eyes,
    background: { type: "solid", color: lightest },
  };
}

/** The output at the print width that gives the symbol `minSideCm`, kept in pixels when set in pixels. */
function printOutput(
  output: OutputSettings,
  minSideCm: number,
  info: QrInfo | undefined,
): OutputSettings {
  const cm = clamp(widthForCodeSide(minSideCm * 10, info) / 10, OUTPUT_LIMITS.cm, output.cm);
  if (output.unit === "cm") return { ...output, cm };
  return {
    ...output,
    px: clamp(Math.ceil(mmToPx(cm * 10, output.dpi)), OUTPUT_LIMITS.px, output.px),
  };
}

/** Applies a one-tap fix from the scan check to the design, or to the print size. */
export function applyFix(state: Editable, fix: Fix, info?: QrInfo): Editable {
  const { design, output } = state;
  switch (fix.code) {
    case "increase_contrast":
      return { design: increaseContrast(design, fix.params.minRatio), output };
    case "set_ecl_h":
      return { design: { ...design, ecl: "H" }, output };
    case "shrink_logo": {
      if (!design.logo) return state;
      const sizeRatio = Math.max(MIN_LOGO_RATIO, Math.floor(fix.params.maxRatio * 1000) / 1000);
      return { design: { ...design, logo: { ...design.logo, sizeRatio } }, output };
    }
    case "increase_quiet_zone":
      return { design: { ...design, quietZone: fix.params.modules }, output };
    case "increase_module_scale":
      return {
        design: { ...design, modules: { ...design.modules, scale: fix.params.minScale } },
        output,
      };
    case "disable_inverted":
      return { design: darkOnLight(design), output };
    case "enlarge_print_size":
      return { design, output: printOutput(output, fix.params.minSideCm, info) };
  }
}
