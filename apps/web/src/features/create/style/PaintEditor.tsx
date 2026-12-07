import type { Paint } from "@quiet-render/render";
import { useT } from "../../../i18n/locale";
import {
  Button,
  ColorField,
  IconButton,
  SegmentedControl,
  Slider,
  type Swatches,
} from "../../../ui";
import { style as messages } from "../messages/style";
import {
  addStop,
  asPaintType,
  MAX_STOPS,
  MIN_STOPS,
  type PaintType,
  removeStop,
  setStopColor,
} from "./paint";

interface PaintEditorProps {
  readonly paint: Paint;
  readonly onChange: (paint: Paint) => void;
  readonly swatches?: Swatches | undefined;
}

export function PaintEditor({ paint, onChange, swatches }: PaintEditorProps) {
  const t = useT();
  const pickerLabel = t(messages.keys.openPicker);
  const types: readonly { value: PaintType; label: string }[] = [
    { value: "solid", label: t(messages.keys.solid) },
    { value: "linear", label: t(messages.keys.linear) },
    { value: "radial", label: t(messages.keys.radial) },
  ];
  return (
    <>
      <SegmentedControl
        label={t(messages.keys.paintType)}
        options={types}
        value={paint.type}
        onValueChange={(type) => onChange(asPaintType(paint, type))}
        block
      />
      {paint.type === "solid" ? (
        <ColorField
          label={t(messages.keys.color)}
          pickerLabel={pickerLabel}
          value={paint.color}
          swatches={swatches}
          onValueChange={(color) => onChange({ ...paint, color })}
        />
      ) : (
        <>
          {paint.stops.map((stop, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: stops have no identity but their place
            <div key={index} className="style-stop">
              <ColorField
                label={t(messages.keys.stopColor, { index: index + 1 })}
                pickerLabel={pickerLabel}
                value={stop.color}
                swatches={swatches}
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
