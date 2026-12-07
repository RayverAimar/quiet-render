import type { InputHTMLAttributes, TextareaHTMLAttributes } from "react";
import { cx } from "../lib/cx";
import { Field, type FieldProps } from "./Field";
import "./TextField.css";

type Managed = "value" | "onChange" | "id" | "className" | "aria-describedby" | "aria-invalid";

interface ValueProps {
  readonly value: string;
  readonly onValueChange: (value: string) => void;
}

export type TextFieldProps = FieldProps &
  ValueProps &
  Omit<InputHTMLAttributes<HTMLInputElement>, Managed> & {
    /** Sets the value in DM Mono: links, codes and numbers read better in it. */
    readonly mono?: boolean;
  };

export function TextField({
  label,
  hint,
  error,
  aside,
  className,
  value,
  onValueChange,
  mono = false,
  type = "text",
  ...rest
}: TextFieldProps) {
  return (
    <Field label={label} hint={hint} error={error} aside={aside} className={className}>
      {(control) => (
        <input
          {...rest}
          {...control}
          type={type}
          className={cx("ui-input", mono && "num")}
          value={value}
          onChange={(event) => onValueChange(event.target.value)}
        />
      )}
    </Field>
  );
}

export type TextAreaProps = FieldProps &
  ValueProps &
  Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, Managed>;

export function TextArea({
  label,
  hint,
  error,
  aside,
  className,
  value,
  onValueChange,
  rows = 4,
  ...rest
}: TextAreaProps) {
  return (
    <Field label={label} hint={hint} error={error} aside={aside} className={className}>
      {(control) => (
        <textarea
          {...rest}
          {...control}
          rows={rows}
          className="ui-input ui-input--area"
          value={value}
          onChange={(event) => onValueChange(event.target.value)}
        />
      )}
    </Field>
  );
}
