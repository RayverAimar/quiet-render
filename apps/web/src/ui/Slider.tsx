import type { CSSProperties } from "react";
import { Field, type FieldProps } from "./Field";
import "./Slider.css";

interface SliderProps extends Omit<FieldProps, "aside"> {
  readonly value: number;
  readonly min: number;
  readonly max: number;
  readonly step?: number;
  readonly onValueChange: (value: number) => void;
  /** The readout beside the label, e.g. `(v) => \`${v} %\``. */
  readonly format?: (value: number) => string;
  readonly disabled?: boolean;
}

export function Slider({
  value,
  min,
  max,
  step = 1,
  onValueChange,
  format = String,
  disabled = false,
  ...field
}: SliderProps) {
  const fill = max > min ? ((value - min) / (max - min)) * 100 : 0;
  return (
    <Field {...field} aside={<output className="ui-slider__value num">{format(value)}</output>}>
      {(control) => (
        <input
          {...control}
          type="range"
          className="ui-slider"
          min={min}
          max={max}
          step={step}
          value={value}
          disabled={disabled}
          aria-valuetext={format(value)}
          style={{ "--fill": `${fill}%` } as CSSProperties}
          onChange={(event) => onValueChange(event.target.valueAsNumber)}
        />
      )}
    </Field>
  );
}
