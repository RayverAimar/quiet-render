import { useEffect, useState } from "react";
import { cx } from "../lib/cx";
import { Field, type FieldProps } from "./Field";
import "./ColorField.css";

export interface Swatches {
  /** Says where the colours come from, e.g. "Your logo's colours". */
  readonly label: string;
  readonly colors: readonly string[];
}

interface ColorFieldProps extends FieldProps {
  /** `#rrggbb`, lower case. */
  readonly value: string;
  readonly onValueChange: (value: string) => void;
  readonly swatches?: Swatches | undefined;
  /** Names the native colour picker, e.g. "Open the colour picker". */
  readonly pickerLabel: string;
}

const HEX = /^#?([0-9a-f]{6})$/i;
const SHORT_HEX = /^#?([0-9a-f])([0-9a-f])([0-9a-f])$/i;

/** `#rrggbb` for anything a person would type as a hex colour, otherwise `undefined`. */
function parseHexColor(raw: string): string | undefined {
  const text = raw.trim();
  const full = HEX.exec(text);
  if (full?.[1]) return `#${full[1].toLowerCase()}`;
  const short = SHORT_HEX.exec(text);
  if (!short) return undefined;
  return `#${short
    .slice(1, 4)
    .map((digit) => digit + digit)
    .join("")}`.toLowerCase();
}

export function ColorField({
  value,
  onValueChange,
  swatches,
  pickerLabel,
  ...field
}: ColorFieldProps) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);

  function type(text: string): void {
    setDraft(text);
    const parsed = parseHexColor(text);
    if (parsed) onValueChange(parsed);
  }

  return (
    <Field {...field}>
      {(control) => (
        <div className="ui-color">
          <div className="ui-color__row">
            <input
              type="color"
              className="ui-color__picker"
              aria-label={pickerLabel}
              value={value}
              onChange={(event) => onValueChange(event.target.value.toLowerCase())}
            />
            <input
              {...control}
              type="text"
              className="ui-input num"
              inputMode="text"
              autoCapitalize="off"
              autoComplete="off"
              spellCheck={false}
              maxLength={7}
              value={draft}
              onChange={(event) => type(event.target.value)}
              onBlur={() => setDraft(value)}
            />
          </div>
          {swatches && swatches.colors.length > 0 && (
            <fieldset className="ui-color__swatches">
              <legend className="ui-color__swatches-label">{swatches.label}</legend>
              {swatches.colors.map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  className={cx("ui-color__swatch", swatch === value && "ui-color__swatch--on")}
                  aria-label={swatch}
                  aria-pressed={swatch === value}
                  style={{ backgroundColor: swatch }}
                  onClick={() => onValueChange(swatch)}
                />
              ))}
            </fieldset>
          )}
        </div>
      )}
    </Field>
  );
}
