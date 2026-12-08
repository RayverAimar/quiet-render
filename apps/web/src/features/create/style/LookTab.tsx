import { THRESHOLDS } from "@quiet-render/check";
import type { Design } from "@quiet-render/render";
import {
  MIN_MODULE_SCALE,
  MODULE_SHAPES,
  type ModuleShape,
  PRESET_IDS,
  type PresetId,
} from "@quiet-render/render";
import { useMemo, useState } from "react";
import { formatPercent } from "../../../i18n/define";
import { useT } from "../../../i18n/locale";
import { cx } from "../../../lib/cx";
import { mapRecord } from "../../../lib/record";
import { Slider, TileGroup } from "../../../ui";
import { useEditor } from "../editor/useEditor";
import { useUndoToast } from "../editor/useUndoToast";
import { style as messages } from "../messages/style";
import { usePreviewOptions } from "../preview/peek";
import { rememberLook } from "./basePreset";
import { ContrastBoost } from "./ContrastBoost";
import { DesignThumb } from "./DesignThumb";
import { MODULE_GLYPHS } from "./glyphs";
import { SHAPE_LABELS } from "./labels";
import { lookChange, PRESET_LABELS } from "./presets";
import { Section } from "./Section";
import { SizeField } from "./SizeField";
import { shapeOptions } from "./shapeOptions";
import { useStyleState } from "./useStyleState";

const withShape = (design: Design, shape: ModuleShape): Design => ({
  ...design,
  modules: { ...design.modules, shape },
});

const KEPT = {
  colors: messages.keys.lookKeptColors,
  frame: messages.keys.lookKeptFrame,
  both: messages.keys.lookKeptBoth,
} as const;

/** Templates first, then the shape of the dots, then how big and how clear the code comes out. */
export function LookTab() {
  const t = useT();
  const { design, change } = useEditor();
  const undoToast = useUndoToast();
  const { presets, look } = useStyleState();
  const [large, setLarge] = useState(false);
  const looks = useMemo(
    () => mapRecord(PRESET_IDS, (id) => lookChange(design, presets[id], presets).design),
    [design, presets],
  );
  const previewPreset = usePreviewOptions(PRESET_IDS, (id) => looks[id]);
  const previewShape = usePreviewOptions(MODULE_SHAPES, (shape) => withShape(design, shape));
  const options = useMemo(
    () =>
      PRESET_IDS.map((id) => ({
        value: id,
        label: t(PRESET_LABELS[id]),
        visual: <DesignThumb design={looks[id]} />,
      })),
    [t, looks],
  );

  function pick(id: PresetId): void {
    const result = lookChange(design, presets[id], presets);
    rememberLook(id, result.design);
    change(() => result.design);
    const kept =
      result.keptColors && result.keptFrame
        ? "both"
        : result.keptColors
          ? "colors"
          : result.keptFrame
            ? "frame"
            : undefined;
    const applied = t(messages.keys.lookApplied, { name: t(PRESET_LABELS[id]) });
    undoToast(kept ? `${applied} ${t(KEPT[kept])}` : applied, "look");
  }

  return (
    <div className="style-stack">
      <div className={cx("style-templates", large && "style-templates--large")}>
        <button
          type="button"
          className="create-link-button style-templates__compare"
          onClick={() => setLarge((on) => !on)}
        >
          {t(large ? messages.keys.compareLooksOff : messages.keys.compareLooks)}
        </button>
        <TileGroup<PresetId>
          label={t(messages.keys.templates)}
          options={options}
          value={look}
          onPreview={previewPreset}
          onValueChange={pick}
        />
      </div>
      <Section title={t(messages.keys.moduleShape)}>
        <TileGroup
          label={t(messages.keys.moduleShape)}
          options={shapeOptions(t, MODULE_SHAPES, MODULE_GLYPHS, SHAPE_LABELS)}
          value={design.modules.shape}
          onPreview={previewShape}
          onValueChange={(shape) => change((current) => withShape(current, shape))}
        />
        <Slider
          label={t(messages.keys.moduleScale)}
          hint={t(messages.keys.moduleScaleHint, {
            min: formatPercent(t.locale, THRESHOLDS.moduleScale),
          })}
          min={MIN_MODULE_SCALE * 100}
          max={100}
          value={Math.round(design.modules.scale * 100)}
          format={(value) => formatPercent(t.locale, value / 100)}
          onValueChange={(value) =>
            change(
              (current) => ({ ...current, modules: { ...current.modules, scale: value / 100 } }),
              "module-scale",
            )
          }
        />
      </Section>
      <Section title={t(messages.keys.sizeAndClarity)}>
        <SizeField />
        <ContrastBoost />
      </Section>
    </div>
  );
}
