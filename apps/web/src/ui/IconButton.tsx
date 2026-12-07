import type { ButtonHTMLAttributes } from "react";
import { cx } from "../lib/cx";
import { Icon, type IconName } from "./Icon";
import { Tooltip } from "./Tooltip";
import "./IconButton.css";

interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  readonly icon: IconName;
  /** The accessible name, also shown as a tooltip. */
  readonly label: string;
  readonly tooltipAlign?: "center" | "end";
  readonly tooltipSide?: "top" | "bottom";
}

export function IconButton({
  icon,
  label,
  tooltipAlign = "center",
  tooltipSide = "bottom",
  type = "button",
  className,
  ...rest
}: IconButtonProps) {
  return (
    <Tooltip label={label} align={tooltipAlign} side={tooltipSide}>
      <button type={type} className={cx("ui-icon-button", className)} aria-label={label} {...rest}>
        <Icon name={icon} />
      </button>
    </Tooltip>
  );
}
