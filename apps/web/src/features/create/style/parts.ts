import type { Design } from "@quiet-render/render";
import type { MessageKey } from "../../../i18n/define";
import { sameValue } from "../../../lib/sameValue";
import { style } from "../messages/style";

/** The layers a design is made of, each with its own panel. */
export const STYLE_PARTS = ["look", "color", "eyes", "logo", "frame", "advanced"] as const;
export type StylePart = (typeof STYLE_PARTS)[number];

export const PART_LABELS: Readonly<Record<StylePart, MessageKey>> = {
  look: style.keys.partLook,
  color: style.keys.partColor,
  eyes: style.keys.partEyes,
  logo: style.keys.partLogo,
  frame: style.keys.partFrame,
  advanced: style.keys.partAdvanced,
};

const PART_OF: Readonly<Record<StylePart, (design: Design) => unknown>> = {
  look: (design) => design.modules,
  color: ({ foreground, background, eyes }) => [
    foreground,
    background,
    eyes.framePaint ?? null,
    eyes.pupilPaint ?? null,
  ],
  eyes: ({ eyes }) => [eyes.frame, eyes.pupil],
  // The logo is the person's own image, never part of a template.
  logo: () => null,
  frame: (design) => design.frame,
  advanced: ({ ecl, quietZone, mask, minVersion }) => [ecl, quietZone, mask, minVersion],
};

/** The parts in which `design` departs from the template it started from. */
export function changedParts(design: Design, base: Design): ReadonlySet<StylePart> {
  // A logo grows the code to make room for itself; that size is the logo's, not a setting changed.
  const reference = design.logo ? { ...base, minVersion: design.minVersion } : base;
  return new Set(
    STYLE_PARTS.filter((part) => !sameValue(PART_OF[part](design), PART_OF[part](reference))),
  );
}
