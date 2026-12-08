import {
  type Design,
  EYE_FRAME_SHAPES,
  EYE_PUPIL_SHAPES,
  type EyeFrameShape,
  type EyePupilShape,
} from "@quiet-render/render";
import { useT } from "../../../i18n/locale";
import { TileGroup } from "../../../ui";
import { useEditor } from "../editor/useEditor";
import { style as messages } from "../messages/style";
import { usePreviewOptions } from "../preview/peek";
import { EYE_FRAME_GLYPHS, EYE_PUPIL_GLYPHS } from "./glyphs";
import { SHAPE_LABELS } from "./labels";
import { Section } from "./Section";
import { shapeOptions } from "./shapeOptions";

const withFrame = (design: Design, frame: EyeFrameShape): Design => ({
  ...design,
  eyes: { ...design.eyes, frame },
});

const withPupil = (design: Design, pupil: EyePupilShape): Design => ({
  ...design,
  eyes: { ...design.eyes, pupil },
});

/** The three corner squares a camera finds first: their ring and their centre. */
export function EyesTab() {
  const t = useT();
  const { design, change } = useEditor();
  const previewFrame = usePreviewOptions(EYE_FRAME_SHAPES, (frame) => withFrame(design, frame));
  const previewPupil = usePreviewOptions(EYE_PUPIL_SHAPES, (pupil) => withPupil(design, pupil));
  return (
    <div className="style-stack">
      <Section title={t(messages.keys.eyeFrame)}>
        <TileGroup
          label={t(messages.keys.eyeFrame)}
          className="style-shapes"
          options={shapeOptions(t, EYE_FRAME_SHAPES, EYE_FRAME_GLYPHS, SHAPE_LABELS)}
          value={design.eyes.frame}
          onPreview={previewFrame}
          onValueChange={(frame) => change((current) => withFrame(current, frame))}
        />
      </Section>
      <Section title={t(messages.keys.eyePupil)}>
        <TileGroup
          label={t(messages.keys.eyePupil)}
          className="style-shapes"
          options={shapeOptions(t, EYE_PUPIL_SHAPES, EYE_PUPIL_GLYPHS, SHAPE_LABELS)}
          value={design.eyes.pupil}
          onPreview={previewPupil}
          onValueChange={(pupil) => change((current) => withPupil(current, pupil))}
        />
      </Section>
    </div>
  );
}
