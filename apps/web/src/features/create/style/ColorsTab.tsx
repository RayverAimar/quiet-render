import type { Design } from "@quiet-render/render";
import { useT } from "../../../i18n/locale";
import { contrastRatio, displayRatio } from "../../../lib/contrast";
import { ColorField, Pill, type PillTone, SegmentedControl, Switch } from "../../../ui";
import { useEditor } from "../editor/useEditor";
import { style as messages } from "../messages/style";
import { PaintEditor } from "./PaintEditor";
import { paintColors } from "./paint";
import { Section } from "./Section";

const WHITE = "#ffffff";

function backdrop(design: Design): string {
  return design.background.type === "solid" ? design.background.color : WHITE;
}

/** The lowest contrast of any paint against the background, as the scan check measures it. */
function worstContrast(design: Design): number {
  const { foreground, eyes } = design;
  const colors = [foreground, eyes.framePaint, eyes.pupilPaint].flatMap((paint) =>
    paint ? paintColors(paint) : [],
  );
  return Math.min(...colors.map((color) => contrastRatio(color, backdrop(design))));
}

function ContrastReadout({ design }: { readonly design: Design }) {
  const t = useT();
  const ratio = worstContrast(design);
  const [tone, note]: [PillTone, string] =
    ratio >= 4.5
      ? ["positive", t(messages.keys.contrastGood)]
      : ratio >= 3
        ? ["caution", t(messages.keys.contrastFair)]
        : ["negative", t(messages.keys.contrastPoor)];
  return (
    <div className="style-contrast" aria-live="polite">
      <Pill tone={tone}>{t(messages.keys.contrast, { ratio: displayRatio(ratio) })}</Pill>
      <p className="style-note">{note}</p>
    </div>
  );
}

function solidColor(design: Design, part: "framePaint" | "pupilPaint"): string {
  const paint = design.eyes[part] ?? design.foreground;
  return paintColors(paint)[0] ?? "#000000";
}

export function ColorsTab() {
  const t = useT();
  const { design, change, logo } = useEditor();
  const pickerLabel = t(messages.keys.openPicker);
  const swatches = logo && { label: t(messages.keys.logoColors), colors: logo.palette };
  const ownEyes = Boolean(design.eyes.framePaint ?? design.eyes.pupilPaint);

  function setEyes(own: boolean): void {
    change((current) => {
      const { framePaint: _frame, pupilPaint: _pupil, ...eyes } = current.eyes;
      if (!own) return { ...current, eyes };
      const color = paintColors(current.foreground)[0] ?? "#000000";
      const paint = { type: "solid", color } as const;
      return { ...current, eyes: { ...eyes, framePaint: paint, pupilPaint: paint } };
    });
  }

  function setEyeColor(part: "framePaint" | "pupilPaint", color: string): void {
    change(
      (current) => ({ ...current, eyes: { ...current.eyes, [part]: { type: "solid", color } } }),
      part,
    );
  }

  return (
    <div className="style-stack">
      <ContrastReadout design={design} />
      <Section title={t(messages.keys.codeColor)}>
        <PaintEditor
          paint={design.foreground}
          swatches={swatches}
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
        {ownEyes && (
          <>
            <ColorField
              label={t(messages.keys.eyeFrameColor)}
              pickerLabel={pickerLabel}
              value={solidColor(design, "framePaint")}
              swatches={swatches}
              onValueChange={(color) => setEyeColor("framePaint", color)}
            />
            <ColorField
              label={t(messages.keys.eyePupilColor)}
              pickerLabel={pickerLabel}
              value={solidColor(design, "pupilPaint")}
              swatches={swatches}
              onValueChange={(color) => setEyeColor("pupilPaint", color)}
            />
          </>
        )}
      </Section>
      <Section title={t(messages.keys.background)}>
        <SegmentedControl
          label={t(messages.keys.backgroundType)}
          options={[
            { value: "solid", label: t(messages.keys.solid) },
            { value: "transparent", label: t(messages.keys.transparent) },
          ]}
          value={design.background.type}
          onValueChange={(type) =>
            change((current) => ({
              ...current,
              background: type === "solid" ? { type, color: backdrop(current) } : { type },
            }))
          }
          block
        />
        {design.background.type === "solid" ? (
          <ColorField
            label={t(messages.keys.color)}
            pickerLabel={pickerLabel}
            value={design.background.color}
            onValueChange={(color) =>
              change((current) => ({ ...current, background: { type: "solid", color } }), "bg")
            }
          />
        ) : (
          <p className="style-note">{t(messages.keys.transparentHint)}</p>
        )}
      </Section>
    </div>
  );
}
