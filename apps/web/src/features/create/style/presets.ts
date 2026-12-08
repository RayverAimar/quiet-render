import { type Design, PRESET_IDS, PRESETS, type PresetId } from "@quiet-render/render";
import type { Translate } from "../../../i18n/catalog";
import type { MessageKey } from "../../../i18n/define";
import { mapRecord } from "../../../lib/record";
import { sameValue } from "../../../lib/sameValue";
import { style } from "../messages/style";

export type Presets = Readonly<Record<PresetId, Design>>;

export const PRESET_LABELS: Readonly<Record<PresetId, MessageKey>> = {
  classic: style.keys.presetClassic,
  "high-contrast": style.keys.presetHighContrast,
  rounded: style.keys.presetRounded,
  dots: style.keys.presetDots,
  "brand-accent": style.keys.presetBrandAccent,
  gradient: style.keys.presetGradient,
  photocopy: style.keys.presetPhotocopy,
  print: style.keys.presetPrint,
  "minimal-eyes": style.keys.presetMinimalEyes,
  ticket: style.keys.presetTicket,
};

const CAPTIONS: Partial<Readonly<Record<PresetId, MessageKey>>> = {
  "brand-accent": style.keys.captionScan,
  ticket: style.keys.captionTicket,
};

export function localizedPresets(t: Translate): Presets {
  return mapRecord(PRESET_IDS, (id) => {
    const preset = PRESETS[id];
    const caption = CAPTIONS[id];
    return caption ? { ...preset, frame: { ...preset.frame, text: t(caption) } } : preset;
  });
}

const shapeOf = ({ modules, eyes }: Design) => [modules, eyes.frame, eyes.pupil];
const colorsOf = ({ foreground, background, eyes }: Design) => [
  foreground,
  background,
  eyes.framePaint ?? null,
  eyes.pupilPaint ?? null,
];
const frameOf = ({ frame }: Design) => frame;
const robustnessOf = ({ ecl, quietZone }: Design) => [ecl, quietZone];

/** Still exactly what some template set there, so nothing of the person's own would be lost. */
function untouched(design: Design, presets: Presets, part: (design: Design) => unknown): boolean {
  const own = part(design);
  return PRESET_IDS.some((id) => sameValue(own, part(presets[id])));
}

export interface LookChange {
  readonly design: Design;
  /** The person's own colours stayed instead of the look's. */
  readonly keptColors: boolean;
  /** The person's own frame and caption stayed instead of the look's. */
  readonly keptFrame: boolean;
}

/**
 * A look restyles the shapes. Its colours, frame and error correction come along only where the
 * design still has a template's own; the logo, its size and the room made for it always stay.
 */
export function lookChange(design: Design, look: Design, presets: Presets): LookChange {
  const colors = untouched(design, presets, colorsOf);
  const frame = untouched(design, presets, frameOf);
  const eyes = colors
    ? look.eyes
    : { ...design.eyes, frame: look.eyes.frame, pupil: look.eyes.pupil };
  return {
    design: {
      ...design,
      modules: look.modules,
      eyes,
      ...(colors && { foreground: look.foreground, background: look.background }),
      ...(frame && { frame: look.frame }),
      ...(untouched(design, presets, robustnessOf) && {
        ecl: look.ecl,
        quietZone: look.quietZone,
      }),
    },
    keptColors: !colors && !sameValue(colorsOf(design), colorsOf(look)),
    keptFrame: !frame && !sameValue(frameOf(design), frameOf(look)),
  };
}

/** The template as it comes; only the person's logo stays. */
export function resetToPreset(design: Design, preset: Design): Design {
  return { ...preset, logo: design.logo };
}

export function matchingPreset(design: Design, presets: Presets): PresetId | undefined {
  const current = { ...design, logo: null };
  return PRESET_IDS.find((id) => sameValue(presets[id], current));
}

/** The look `design` wears: the exact template, else one with its shapes, `preferred` first. */
export function matchingLook(
  design: Design,
  presets: Presets,
  preferred?: PresetId,
): PresetId | undefined {
  const exact = matchingPreset(design, presets);
  if (exact) return exact;
  const shape = shapeOf(design);
  const shaped = PRESET_IDS.filter((id) => sameValue(shape, shapeOf(presets[id])));
  return preferred && shaped.includes(preferred) ? preferred : shaped[0];
}
