import { useEffect, useState } from "react";
import { TextField, type TextFieldProps } from "../../../ui";

interface NumberFieldProps
  extends Omit<TextFieldProps, "value" | "onValueChange" | "type" | "inputMode" | "mono"> {
  readonly value: number;
  readonly min: number;
  readonly max: number;
  /** Whole numbers only. */
  readonly integer?: boolean;
  readonly onValueChange: (value: number) => void;
}

/** A typed number: every keystroke in range applies, and leaving the field snaps it back in range. */
export function NumberField({
  value,
  min,
  max,
  integer = false,
  onValueChange,
  ...field
}: NumberFieldProps) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(value)), [value]);

  function parse(text: string): number | undefined {
    const parsed = Number(text.trim().replace(",", "."));
    if (text.trim() === "" || !Number.isFinite(parsed)) return undefined;
    return integer ? Math.round(parsed) : parsed;
  }

  return (
    <TextField
      {...field}
      mono
      inputMode={integer ? "numeric" : "decimal"}
      value={draft}
      onValueChange={(text) => {
        setDraft(text);
        const parsed = parse(text);
        if (parsed !== undefined && parsed >= min && parsed <= max) onValueChange(parsed);
      }}
      onBlur={() => {
        const parsed = parse(draft);
        const next = parsed === undefined ? value : Math.min(max, Math.max(min, parsed));
        setDraft(String(next));
        if (next !== value) onValueChange(next);
      }}
    />
  );
}
