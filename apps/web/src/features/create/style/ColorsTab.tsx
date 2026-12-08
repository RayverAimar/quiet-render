import { parseHex, relativeLuminance, THRESHOLDS } from "@quiet-render/check";
import type { Design } from "@quiet-render/render";
import { useT } from "../../../i18n/locale";
import { displayRatio } from "../../../lib/contrast";
import {
  Collapse,
  Pill,
  type PillTone,
  SegmentedControl,
  type Swatches,
  Switch,
} from "../../../ui";
import { useEditor } from "../editor/useEditor";
import { style as messages } from "../messages/style";
import { usePreviewOptions } from "../preview/peek";
import { ContrastBoost } from "./ContrastBoost";
import { worstContrast } from "./contrast";
import { PaintEditor } from "./PaintEditor";
import { PreviewColorField } from "./PreviewColorField";
import { paintColors } from "./paint";
import { Section } from "./Section";
import { SUGGESTED_BACKGROUNDS, SUGGESTED_PAINTS, swatchNames } from "./swatches";

const WHITE = "#ffffff";
const BACKGROUND_TYPES = ["solid", "transparent"] as const;
type BackgroundType = (typeof BACKGROUND_TYPES)[number];

function backdrop(design: Design): string {
  return design.background.type === "solid" ? design.background.color : WHITE;
}

function ContrastReadout({ design }: { readonly design: Design }) {
  const t = useT();
  const ratio = worstContrast(design);
  const ground = relativeLuminance(parseHex(backdrop(design)));
  const inverted = paintColors(design.foreground).every(
    (color) => relativeLuminance(parseHex(color)) > ground,
  );
  const [tone, note]: [PillTone, string] =
    ratio >= THRESHOLDS.contrastWarning
      ? inverted
        ? ["caution", t(messages.keys.contrastInverted)]
        : ["positive", t(messages.keys.contrastGood)]
      : ratio >= THRESHOLDS.contrastError
        ? ["caution", t(messages.keys.contrastFair)]
        : ["negative", t(messages.keys.contrastPoor)];
  return (
    <div className="style-contrast" aria-live="polite">
      <Pill tone={tone}>{t(messages.keys.contrast, { ratio: displayRatio(ratio) })}</Pill>
      <p className="style-note">{note}</p>
    </div>
  );
}

type EyePart = "framePaint" | "pupilPaint";

function solidColor(design: Design, part: EyePart): string {
  const paint = design.eyes[part] ?? design.foreground;
  return paintColors(paint)[0] ?? "#000000";
}

const withEyeColor = (design: Design, part: EyePart, color: string): Design => ({
  ...design,
  eyes: { ...design.eyes, [part]: { type: "solid", color } },
});

function withBackground(design: Design, type: BackgroundType, color = backdrop(design)): Design {
  return { ...design, background: type === "solid" ? { type, color } : { type } };
}

export function ColorsTab() {
  const t = useT();
  const { design, change, logo } = useEditor();
  const pickerLabel = t(messages.keys.openPicker);
  const swatches: Swatches = logo
    ? { label: t(messages.keys.logoColors), colors: logo.palette }
    : {
        label: t(messages.keys.suggestedColors),
        colors: Object.keys(SUGGESTED_PAINTS),
        names: swatchNames(t, SUGGESTED_PAINTS),
      };
  const backgroundSwatches: Swatches = {
    label: t(messages.keys.suggestedColors),
    colors: Object.keys(SUGGESTED_BACKGROUNDS),
    names: swatchNames(t, SUGGESTED_BACKGROUNDS),
  };
  const ownEyes = Boolean(design.eyes.framePaint ?? design.eyes.pupilPaint);
  const previewBackground = usePreviewOptions(BACKGROUND_TYPES, (type) =>
    withBackground(design, type),
  );

  function setEyes(own: boolean): void {
    change((current) => {
      const { framePaint: _frame, pupilPaint: _pupil, ...eyes } = current.eyes;
      if (!own) return { ...current, eyes };
      const color = paintColors(current.foreground)[0] ?? "#000000";
      const paint = { type: "solid", color } as const;
      return { ...current, eyes: { ...eyes, framePaint: paint, pupilPaint: paint } };
    });
  }

  const eyeField = (part: EyePart, label: string) => (
    <PreviewColorField
      label={label}
      pickerLabel={pickerLabel}
      value={solidColor(design, part)}
      swatches={swatches}
      previewOf={(color) => withEyeColor(design, part, color)}
      onValueChange={(color) => change((current) => withEyeColor(current, part, color), part)}
    />
  );

  return (
    <div className="style-stack">
      <ContrastReadout design={design} />
      <ContrastBoost />
      <Section title={t(messages.keys.codeColor)}>
        <PaintEditor
          paint={design.foreground}
          swatches={swatches}
          previewOf={(foreground) => ({ ...design, foreground })}
          onChange={(foreground) => change((current) => ({ ...current, foreground }), "foreground")}
        />
      </Section>
      <Section title={t(messages.keys.eyes)}>
        <Switch
          label={t(messages.keys.eyesOwnColor)}
          hint={t(messages.keys.eyesOwnColorHint)}
          checked={ownEyes}
          onCheckedChange={setEyes}
        />
        <Collapse open={ownEyes}>
          <div className="style-section">
            {eyeField("framePaint", t(messages.keys.eyeFrameColor))}
            {eyeField("pupilPaint", t(messages.keys.eyePupilColor))}
          </div>
        </Collapse>
      </Section>
      <Section title={t(messages.keys.background)}>
        <SegmentedControl
          label={t(messages.keys.backgroundType)}
          options={[
            { value: "solid", label: t(messages.keys.solid) },
            { value: "transparent", label: t(messages.keys.transparent) },
          ]}
          value={design.background.type}
          onPreview={previewBackground}
          onValueChange={(type) => change((current) => withBackground(current, type))}
          block
        />
        {design.background.type === "solid" ? (
          <PreviewColorField
            label={t(messages.keys.backgroundColor)}
            pickerLabel={pickerLabel}
            value={design.background.color}
            swatches={backgroundSwatches}
            previewOf={(color) => withBackground(design, "solid", color)}
            onValueChange={(color) =>
              change((current) => withBackground(current, "solid", color), "bg")
            }
          />
        ) : (
          <p className="style-note">{t(messages.keys.transparentHint)}</p>
        )}
      </Section>
    </div>
  );
}
