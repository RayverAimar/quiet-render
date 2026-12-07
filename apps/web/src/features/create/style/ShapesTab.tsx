import { THRESHOLDS } from "@quiet-render/check";
import {
  EYE_FRAME_SHAPES,
  EYE_PUPIL_SHAPES,
  MIN_MODULE_SCALE,
  MODULE_SHAPES,
} from "@quiet-render/render";
import { formatPercent } from "../../../i18n/define";
import { useT } from "../../../i18n/locale";
import { Slider, TileGroup } from "../../../ui";
import { useEditor } from "../editor/useEditor";
import { style as messages } from "../messages/style";
import { EYE_FRAME_GLYPHS, EYE_PUPIL_GLYPHS, MODULE_GLYPHS } from "./glyphs";
import { SHAPE_LABELS } from "./labels";
import { Section } from "./Section";
import { shapeOptions } from "./shapeOptions";

export function ShapesTab() {
  const t = useT();
  const { design, change } = useEditor();
  return (
    <div className="style-stack">
      <Section title={t(messages.keys.moduleShape)}>
        <TileGroup
          label={t(messages.keys.moduleShape)}
          options={shapeOptions(t, MODULE_SHAPES, MODULE_GLYPHS, SHAPE_LABELS)}
          value={design.modules.shape}
          onValueChange={(shape) =>
            change((current) => ({ ...current, modules: { ...current.modules, shape } }))
          }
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
      <Section title={t(messages.keys.eyeFrame)}>
        <TileGroup
          label={t(messages.keys.eyeFrame)}
          options={shapeOptions(t, EYE_FRAME_SHAPES, EYE_FRAME_GLYPHS, SHAPE_LABELS)}
          value={design.eyes.frame}
          onValueChange={(frame) =>
            change((current) => ({ ...current, eyes: { ...current.eyes, frame } }))
          }
        />
      </Section>
      <Section title={t(messages.keys.eyePupil)}>
        <TileGroup
          label={t(messages.keys.eyePupil)}
          options={shapeOptions(t, EYE_PUPIL_SHAPES, EYE_PUPIL_GLYPHS, SHAPE_LABELS)}
          value={design.eyes.pupil}
          onValueChange={(pupil) =>
            change((current) => ({ ...current, eyes: { ...current.eyes, pupil } }))
          }
        />
      </Section>
    </div>
  );
}
