import { type Design, PRESET_IDS, PRESETS, type PresetId } from "@quiet-render/render";
import type { Translate } from "../../../i18n/catalog";
import type { MessageKey } from "../../../i18n/define";
import { mapRecord } from "../../../lib/record";
import { style } from "../messages/style";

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

/** The presets with their captions in the person's language. */
export function localizedPresets(t: Translate): Readonly<Record<PresetId, Design>> {
  return mapRecord(PRESET_IDS, (id) => {
    const preset = PRESETS[id];
    const caption = CAPTIONS[id];
    return caption ? { ...preset, frame: { ...preset.frame, text: t(caption) } } : preset;
  });
}

/** A template styles the code; the logo is the person's own and stays. */
export function applyPreset(design: Design, preset: Design): Design {
  return { ...preset, logo: design.logo };
}

export function matchingPreset(
  design: Design,
  presets: Readonly<Record<PresetId, Design>>,
): PresetId | undefined {
  const current = JSON.stringify({ ...design, logo: null });
  return PRESET_IDS.find((id) => JSON.stringify(presets[id]) === current);
}
