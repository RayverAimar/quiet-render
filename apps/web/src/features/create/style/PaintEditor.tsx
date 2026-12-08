import type { Design, Paint } from "@quiet-render/render";
import { useT } from "../../../i18n/locale";
import { Button, IconButton, SegmentedControl, Slider, type Swatches } from "../../../ui";
import { style as messages } from "../messages/style";
import { usePreviewOptions } from "../preview/peek";
import { PreviewColorField } from "./PreviewColorField";
import {
  addStop,
  asPaintType,
  MAX_STOPS,
  MIN_STOPS,
  type PaintType,
  removeStop,
  setStopColor,
} from "./paint";

const PAINT_TYPES: readonly PaintType[] = ["solid", "linear", "radial"];

interface PaintEditorProps {
  readonly paint: Paint;
  readonly onChange: (paint: Paint) => void;
  /** The design with another paint, for trying options on the stage. */
  readonly previewOf: (paint: Paint) => Design;
  readonly swatches?: Swatches | undefined;
}

export function PaintEditor({ paint, onChange, previewOf, swatches }: PaintEditorProps) {
  const t = useT();
  const pickerLabel = t(messages.keys.openPicker);
  const labels = {
    solid: t(messages.keys.solid),
    linear: t(messages.keys.linear),
    radial: t(messages.keys.radial),
  } as const;
  const previewType = usePreviewOptions(PAINT_TYPES, (type) => previewOf(asPaintType(paint, type)));
  return (
    <>
      <SegmentedControl
        label={t(messages.keys.paintType)}
        options={PAINT_TYPES.map((value) => ({ value, label: labels[value] }))}
        value={paint.type}
        onPreview={previewType}
        onValueChange={(type) => onChange(asPaintType(paint, type))}
        block
      />
      {paint.type === "solid" ? (
        <PreviewColorField
          label={t(messages.keys.color)}
          pickerLabel={pickerLabel}
          value={paint.color}
          swatches={swatches}
          previewOf={(color) => previewOf({ ...paint, color })}
          onValueChange={(color) => onChange({ ...paint, color })}
        />
      ) : (
        <>
          {paint.stops.map((stop, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: stops have no identity but their place
            <div key={index} className="style-stop">
              <PreviewColorField
                label={t(messages.keys.stopColor, { index: index + 1 })}
                pickerLabel={pickerLabel}
                value={stop.color}
                swatches={swatches}
                previewOf={(color) => previewOf(setStopColor(paint, index, color))}
                onValueChange={(color) => onChange(setStopColor(paint, index, color))}
              />
              {paint.stops.length > MIN_STOPS && (
                <IconButton
                  icon="trash"
                  label={t(messages.keys.removeStop, { index: index + 1 })}
                  tooltipAlign="end"
                  onClick={() => onChange(removeStop(paint, index))}
                />
              )}
            </div>
          ))}
          {paint.stops.length < MAX_STOPS && (
            <Button size="sm" icon="plus" onClick={() => onChange(addStop(paint))}>
              {t(messages.keys.addStop)}
            </Button>
          )}
          {paint.type === "linear" && (
            <Slider
              label={t(messages.keys.angle)}
              min={0}
              max={360}
              step={5}
              value={paint.angle}
              format={(value) => t(messages.keys.degrees, { value })}
              onValueChange={(angle) => onChange({ ...paint, angle })}
            />
          )}
        </>
      )}
    </>
  );
}
