import { type ReactNode, useId } from "react";
import { cx } from "../lib/cx";
import { Icon, type IconName } from "./Icon";
import { revealOnFocus } from "./reveal";

export interface RadioOption<T extends string> {
  readonly value: T;
  readonly label: string;
  readonly icon?: IconName;
  /** A picture of the choice, shown above its label in a `TileGroup`. */
  readonly visual?: ReactNode;
}

export interface RadioOptionsProps<T extends string> {
  /** Names the group for assistive technology. */
  readonly label: string;
  readonly options: readonly RadioOption<T>[];
  /** `undefined` leaves every option unchecked. */
  readonly value: T | undefined;
  readonly onValueChange: (value: T) => void;
  /** Called with the option a mouse rests on or the keyboard reaches, and `undefined` when it leaves. */
  readonly onPreview?: (value: T | undefined) => void;
  readonly className?: string | undefined;
}

interface RadioOptionsBaseProps<T extends string> extends RadioOptionsProps<T> {
  /** Block class; items get `__item` and their face `__face`. */
  readonly block: string;
  readonly iconSize?: number;
  readonly children?: ReactNode;
}

/** Native radios behind styled faces: arrow keys, form semantics and focus come for free. */
export function RadioOptions<T extends string>({
  label,
  options,
  value,
  onValueChange,
  onPreview,
  block,
  className,
  iconSize = 16,
}: RadioOptionsBaseProps<T>) {
  const name = useId();
  return (
    <div role="radiogroup" aria-label={label} className={cx(block, className)}>
      {options.map((option) => (
        <label
          key={option.value}
          className={`${block}__item`}
          onPointerEnter={(event) => {
            if (event.pointerType === "mouse") onPreview?.(option.value);
          }}
          onPointerLeave={() => onPreview?.(undefined)}
        >
          <input
            type="radio"
            className="ui-visually-hidden"
            name={name}
            value={option.value}
            checked={option.value === value}
            onChange={() => onValueChange(option.value)}
            onFocus={(event) => {
              revealOnFocus(event);
              if (event.currentTarget.matches(":focus-visible")) onPreview?.(option.value);
            }}
            onBlur={() => onPreview?.(undefined)}
          />
          <span className={`${block}__face`}>
            {option.visual}
            {option.icon && <Icon name={option.icon} size={iconSize} />}
            <span className={`${block}__label`}>{option.label}</span>
          </span>
        </label>
      ))}
    </div>
  );
}
