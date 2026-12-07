import type { SelectHTMLAttributes } from "react";
import { Field, type FieldProps } from "./Field";
import { Icon } from "./Icon";
import "./Select.css";

export interface Option<T extends string> {
  readonly value: T;
  readonly label: string;
}

type Managed = "value" | "onChange" | "id" | "className" | "aria-describedby" | "aria-invalid";

type SelectProps<T extends string> = FieldProps &
  Omit<SelectHTMLAttributes<HTMLSelectElement>, Managed | "multiple"> & {
    readonly options: readonly Option<T>[];
    readonly value: T;
    readonly onValueChange: (value: T) => void;
  };

export function Select<T extends string>({
  label,
  hint,
  error,
  aside,
  className,
  options,
  value,
  onValueChange,
  ...rest
}: SelectProps<T>) {
  return (
    <Field label={label} hint={hint} error={error} aside={aside} className={className}>
      {(control) => (
        <span className="ui-select">
          <select
            {...rest}
            {...control}
            className="ui-input ui-select__control"
            value={value}
            onChange={(event) => {
              const next = options.find((option) => option.value === event.target.value);
              if (next) onValueChange(next.value);
            }}
          >
            {options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <Icon name="chevron-down" size={16} className="ui-select__chevron" />
        </span>
      )}
    </Field>
  );
}
