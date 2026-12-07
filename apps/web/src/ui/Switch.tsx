import { type ReactNode, useId } from "react";
import "./Switch.css";

interface SwitchProps {
  readonly label: string;
  readonly hint?: ReactNode;
  readonly checked: boolean;
  readonly onCheckedChange: (checked: boolean) => void;
  readonly disabled?: boolean;
}

export function Switch({ label, hint, checked, onCheckedChange, disabled = false }: SwitchProps) {
  const labelId = useId();
  const hintId = useId();
  return (
    <label className="ui-switch">
      <span className="ui-switch__text">
        <span id={labelId} className="ui-switch__label">
          {label}
        </span>
        {hint && (
          <span id={hintId} className="ui-switch__hint">
            {hint}
          </span>
        )}
      </span>
      <input
        type="checkbox"
        role="switch"
        className="ui-switch__input"
        checked={checked}
        aria-checked={checked}
        aria-labelledby={labelId}
        disabled={disabled}
        aria-describedby={hint ? hintId : undefined}
        onChange={(event) => onCheckedChange(event.target.checked)}
      />
    </label>
  );
}
