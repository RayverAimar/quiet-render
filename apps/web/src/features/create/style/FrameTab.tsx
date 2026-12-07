import { checkText } from "@quiet-render/payloads";
import {
  captionFont,
  type Design,
  FONT_IDS,
  type FontId,
  FRAME_STYLES,
  type FrameStyle,
  MAX_FRAME_TEXT,
} from "@quiet-render/render";
import { useMemo } from "react";
import type { Translate } from "../../../i18n/catalog";
import { describeIssue } from "../../../i18n/describe";
import { useT } from "../../../i18n/locale";
import { ColorField, Notice, Select, TextField, TileGroup } from "../../../ui";
import { useEditor } from "../editor/useEditor";
import { style as messages } from "../messages/style";
import { DesignThumb } from "./DesignThumb";
import { FRAME_LABELS } from "./labels";
import { useMissingGlyphs } from "./useMissingGlyphs";

// Typeface names are proper nouns, the same in every language.
const FONT_NAMES: Readonly<Record<FontId, string>> = {
  "bricolage-grotesque": "Bricolage Grotesque",
  newsreader: "Newsreader",
  "dm-mono": "DM Mono",
};
const FONT_OPTIONS = FONT_IDS.map((id) => ({ value: id, label: FONT_NAMES[id] }));

function hasCaption(design: Design): boolean {
  return captionFont({ ...design, frame: { ...design.frame, text: "x" } }) !== undefined;
}

// An empty caption would draw a blank band, so a captioned frame starts with a real one.
function withFrameStyle(t: Translate, design: Design, style: FrameStyle): Design {
  const frame = { ...design.frame, style };
  const next = { ...design, frame };
  if (!hasCaption(next) || frame.text !== "") return next;
  return { ...design, frame: { ...frame, text: t(messages.keys.captionScan) } };
}

export function FrameTab() {
  const t = useT();
  const { design, change } = useEditor();
  const { frame } = design;
  const pickerLabel = t(messages.keys.openPicker);
  const captioned = hasCaption(design);
  const [textIssue] = checkText("frame", frame.text, false).issues;
  const missing = useMissingGlyphs(frame.text, frame.font, captioned);
  const options = useMemo(
    () =>
      FRAME_STYLES.map((style) => ({
        value: style,
        label: t(FRAME_LABELS[style]),
        visual: <DesignThumb design={withFrameStyle(t, design, style)} />,
      })),
    [t, design],
  );

  function set(patch: Partial<Design["frame"]>, key?: string): void {
    change((current) => ({ ...current, frame: { ...current.frame, ...patch } }), key);
  }

  return (
    <div className="style-stack">
      <div className="style-frames">
        <TileGroup
          label={t(messages.keys.frameStyle)}
          options={options}
          value={frame.style}
          onValueChange={(style) => change((current) => withFrameStyle(t, current, style))}
        />
      </div>
      {captioned && (
        <>
          <TextField
            label={t(messages.keys.frameText)}
            placeholder={t(messages.keys.frameTextPlaceholder)}
            error={textIssue && describeIssue(t, textIssue)}
            maxLength={MAX_FRAME_TEXT}
            value={frame.text}
            onValueChange={(text) => set({ text }, "frame-text")}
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
          <Select
            label={t(messages.keys.frameFont)}
            options={FONT_OPTIONS}
            value={frame.font}
            onValueChange={(font) => set({ font })}
          />
        </>
      )}
      {frame.style !== "none" && (
        <ColorField
          label={t(messages.keys.frameColor)}
          pickerLabel={pickerLabel}
          value={frame.color}
          onValueChange={(color) => set({ color }, "frame-color")}
        />
      )}
      {captioned && (
        <ColorField
          label={t(messages.keys.frameTextColor)}
          pickerLabel={pickerLabel}
          value={frame.textColor}
          onValueChange={(textColor) => set({ textColor }, "frame-text-color")}
        />
      )}
    </div>
  );
}
