import type { ButtonHTMLAttributes } from "react";
import { cx } from "../lib/cx";
import { Icon, type IconName } from "./Icon";
import { RadioOptions, type RadioOptionsProps } from "./RadioOptions";
import "./Chip.css";

interface ChipProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "aria-pressed"> {
  /** A toggle chip when given; a plain action chip otherwise. */
  readonly pressed?: boolean;
  readonly icon?: IconName;
}

export function Chip({ pressed, icon, type = "button", className, children, ...rest }: ChipProps) {
  return (
    <button type={type} className={cx("ui-chip", className)} aria-pressed={pressed} {...rest}>
      {icon && <Icon name={icon} size={16} />}
      {children}
    </button>
  );
}

/** One choice among several, in a row that scrolls sideways instead of wrapping. */
export function ChipGroup<T extends string>(props: RadioOptionsProps<T>) {
  return <RadioOptions {...props} block="ui-chips" />;
}
