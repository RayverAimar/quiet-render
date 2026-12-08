import { useEffect, useState } from "react";
import { cx } from "../lib/cx";
import { Field, type FieldProps } from "./Field";
import "./ColorField.css";

export interface Swatches {
  /** Says where the colours come from, e.g. "Your logo's colours". */
  readonly label: string;
  readonly colors: readonly string[];
  /** A name per colour for its label and tooltip, e.g. "Teal (#1d6a64)"; the hex otherwise. */
  readonly names?: Readonly<Record<string, string>>;
}

interface ColorFieldProps extends FieldProps {
  /** `#rrggbb`, lower case. */
  readonly value: string;
  readonly onValueChange: (value: string) => void;
  readonly swatches?: Swatches | undefined;
  /** Names the native colour picker, e.g. "Open the colour picker". */
  readonly pickerLabel: string;
  /** The swatch a mouse rests on, `undefined` when it leaves; focus alone never previews. */
  readonly onPreview?: ((color: string | undefined) => void) | undefined;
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
  onPreview,
  ...field
}: ColorFieldProps) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);

  // Six digits apply as they are typed; three only on leaving, as they are on the way to six.
  function type(text: string): void {
    setDraft(text);
    if (HEX.test(text.trim())) onValueChange(parseHexColor(text) ?? value);
  }

  function settle(): void {
    const parsed = parseHexColor(draft);
    if (parsed && parsed !== value) onValueChange(parsed);
    else setDraft(value);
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
              onBlur={settle}
              onKeyDown={(event) => {
                if (event.key === "Enter") settle();
              }}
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
                  aria-label={swatches.names?.[swatch] ?? swatch}
                  title={swatches.names?.[swatch] ?? swatch}
                  aria-pressed={swatch === value}
                  style={{ backgroundColor: swatch }}
                  onClick={() => onValueChange(swatch)}
                  onPointerEnter={(event) => {
                    if (event.pointerType === "mouse") onPreview?.(swatch);
                  }}
                  onPointerLeave={() => onPreview?.(undefined)}
                />
              ))}
            </fieldset>
          )}
        </div>
      )}
    </Field>
  );
}
