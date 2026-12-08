import { cx } from "../lib/cx";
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
  className,
  ...group
}: SegmentedControlProps<T>) {
  return (
    <RadioOptions
      {...group}
      block="ui-segmented"
      className={cx(size === "sm" && "ui-segmented--sm", block && "ui-segmented--block", className)}
    />
  );
}
