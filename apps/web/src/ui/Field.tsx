import { type ReactNode, useId } from "react";
import { cx } from "../lib/cx";
import "./Field.css";

/** Spread onto the control so its label, hint and error are announced with it. */
interface ControlProps {
  readonly id: string;
  readonly "aria-describedby": string | undefined;
  readonly "aria-invalid": true | undefined;
}

export interface FieldProps {
  readonly label: string;
  /** What the field accepts; stays visible. */
  readonly hint?: ReactNode;
  /** Blocks the result; replaces the hint. */
  readonly error?: ReactNode;
  /** Shown at the end of the label row, e.g. a slider's value. */
  readonly aside?: ReactNode;
  readonly className?: string | undefined;
}

interface FieldLayoutProps extends FieldProps {
  readonly children: (control: ControlProps) => ReactNode;
}

export function Field({ label, hint, error, aside, className, children }: FieldLayoutProps) {
  const id = useId();
  const noteId = `${id}-note`;
  const note = error ?? hint;
  return (
    <div className={cx("ui-field", className)}>
      <div className="ui-field__head">
        <label className="ui-field__label" htmlFor={id}>
          {label}
        </label>
        {aside}
      </div>
      {children({
        id,
        "aria-describedby": note ? noteId : undefined,
        "aria-invalid": error ? true : undefined,
      })}
      {note && (
        <p id={noteId} className={cx("ui-field__note", Boolean(error) && "ui-field__note--error")}>
          {note}
        </p>
      )}
    </div>
  );
}
