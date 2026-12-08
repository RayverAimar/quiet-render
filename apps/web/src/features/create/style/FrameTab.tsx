import { checkText } from "@quiet-render/payloads";
import {
  type Design,
  FONT_IDS,
  type FontData,
  type FontId,
  FRAME_STYLES,
  MAX_FRAME_TEXT,
  textOutline,
} from "@quiet-render/render";
import { useMemo } from "react";
import { describeIssue } from "../../../i18n/describe";
import { useT } from "../../../i18n/locale";
import { Collapse, ColorField, Notice, TextField, TileGroup } from "../../../ui";
import { useEditor } from "../editor/useEditor";
import { style as messages } from "../messages/style";
import { usePreviewOptions } from "../preview/peek";
import { DesignThumb } from "./DesignThumb";
import { hasCaption, withCaption, withFrameStyle } from "./frame";
import { FRAME_LABELS } from "./labels";
import { Section } from "./Section";
import { useFonts } from "./useFonts";
import { useMissingGlyphs } from "./useMissingGlyphs";

// Typeface names are proper nouns, the same in every language.
const FONT_NAMES: Readonly<Record<FontId, string>> = {
  "bricolage-grotesque": "Bricolage Grotesque",
  newsreader: "Newsreader",
  nunito: "Nunito",
  jost: "Jost",
  oswald: "Oswald",
  "libre-baskerville": "Libre Baskerville",
  caveat: "Caveat",
  "dm-mono": "DM Mono",
};

const SAMPLE_BOX = { x: 0, y: 0, width: 120, height: 44 };

/** The caption as it will print, in one typeface, drawn from the same outlines as the code. */
function FontSample({
  font,
  text,
}: {
  readonly font: FontData | undefined;
  readonly text: string;
}) {
  return (
    <svg className="style-font" viewBox="0 0 120 44" aria-hidden="true">
      {font && <path d={textOutline(text, font, SAMPLE_BOX)} />}
    </svg>
  );
}

const withFrame = (design: Design, patch: Partial<Design["frame"]>): Design => ({
  ...design,
  frame: { ...design.frame, ...patch },
});

export function FrameTab() {
  const t = useT();
  const { design, change } = useEditor();
  const { frame } = design;
  const pickerLabel = t(messages.keys.openPicker);
  const captioned = hasCaption(design);
  const [textIssue] = checkText("frame", frame.text, false).issues;
  const missing = useMissingGlyphs(frame.text, frame.font, captioned);
  const fonts = useFonts(captioned);
  const caption = t(messages.keys.captionScan);
  const previewFrame = usePreviewOptions(FRAME_STYLES, (style) =>
    withFrameStyle(design, style, caption),
  );
  const previewFont = usePreviewOptions(FONT_IDS, (font) => withFrame(design, { font }));
  const sampleText = frame.text.trim() || caption;
  const fontOptions = useMemo(
    () =>
      FONT_IDS.map((id) => ({
        value: id,
        label: FONT_NAMES[id],
        visual: <FontSample font={fonts?.[id]} text={sampleText} />,
      })),
    [fonts, sampleText],
  );
  const options = useMemo(
    () =>
      FRAME_STYLES.map((style) => ({
        value: style,
        label: t(FRAME_LABELS[style]),
        visual: <DesignThumb design={withFrameStyle(design, style, caption)} />,
      })),
    [t, design, caption],
  );

  function set(patch: Partial<Design["frame"]>, key?: string): void {
    change((current) => withFrame(current, patch), key);
  }

  return (
    <div className="style-stack">
      <TextField
        label={t(messages.keys.frameText)}
        placeholder={t(messages.keys.frameTextPlaceholder)}
        hint={captioned ? undefined : t(messages.keys.frameTextHint)}
        error={textIssue && describeIssue(t, textIssue)}
        aside={
          <span className="style-count num" aria-hidden="true">
            {t(messages.keys.frameTextCount, { count: frame.text.length, max: MAX_FRAME_TEXT })}
          </span>
        }
        maxLength={MAX_FRAME_TEXT}
        value={frame.text}
        onValueChange={(text) => change((current) => withCaption(current, text), "frame-text")}
      />
      {missing.length > 0 && (
        <Notice tone="caution">
          {t(
            missing.length === 1
              ? messages.keys.frameTextMissingOne
              : messages.keys.frameTextMissingOther,
            { chars: missing.join(" ") },
          )}
        </Notice>
      )}
      <Section title={t(messages.keys.frameStyle)}>
        <div className="style-frames">
          <TileGroup
            label={t(messages.keys.frameStyle)}
            options={options}
            value={frame.style}
            onPreview={previewFrame}
            onValueChange={(style) => change((current) => withFrameStyle(current, style, caption))}
          />
        </div>
      </Section>
      <Collapse open={captioned}>
        <Section title={t(messages.keys.frameFont)}>
          <TileGroup
            label={t(messages.keys.frameFont)}
            className="style-fonts"
            options={fontOptions}
            value={frame.font}
            onPreview={previewFont}
            onValueChange={(font) => set({ font })}
          />
        </Section>
      </Collapse>
      <Collapse open={frame.style !== "none"}>
        <div className="style-stack">
          <ColorField
            label={t(messages.keys.frameColor)}
            pickerLabel={pickerLabel}
            value={frame.color}
            onValueChange={(color) => set({ color }, "frame-color")}
          />
          {captioned && (
            <ColorField
              label={t(messages.keys.frameTextColor)}
              pickerLabel={pickerLabel}
              value={frame.textColor}
              onValueChange={(textColor) => set({ textColor }, "frame-text-color")}
            />
          )}
        </div>
      </Collapse>
    </div>
  );
}
