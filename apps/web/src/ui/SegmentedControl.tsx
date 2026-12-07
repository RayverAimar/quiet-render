import { RadioOptions, type RadioOptionsProps } from "./RadioOptions";
import "./SegmentedControl.css";

interface SegmentedControlProps<T extends string> extends RadioOptionsProps<T> {
  readonly size?: "md" | "sm";
  /** Stretches the options over the container; for narrow screens only. */
  readonly block?: boolean;
}

export function SegmentedControl<T extends string>({
  size = "md",
  block = false,
  ...group
}: SegmentedControlProps<T>) {
  const modifiers = `${size === "sm" ? "ui-segmented--sm" : ""} ${block ? "ui-segmented--block" : ""}`;
  return <RadioOptions {...group} block="ui-segmented" className={modifiers.trim() || undefined} />;
}
