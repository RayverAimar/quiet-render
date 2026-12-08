import { type ButtonHTMLAttributes, type MouseEvent, useId } from "react";
import { cx } from "../lib/cx";
import { Icon, type IconName } from "./Icon";
import { Tooltip } from "./Tooltip";
import "./IconButton.css";

interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  readonly icon: IconName;
  /** The accessible name, also shown as a tooltip. */
  readonly label: string;
  /** A shortcut shown after the label in the tooltip, e.g. "⌘Z". */
  readonly shortcut?: string | undefined;
  /** Turns the button off and says why in its tooltip; it stays focusable. */
  readonly disabledReason?: string | undefined;
  readonly tooltipAlign?: "center" | "end";
  readonly tooltipSide?: "top" | "bottom";
}

export function IconButton({
  icon,
  label,
  shortcut,
  disabledReason,
  tooltipAlign = "center",
  tooltipSide = "bottom",
  type = "button",
  className,
  onClick,
  ...rest
}: IconButtonProps) {
  const reasonId = useId();
  const off = disabledReason !== undefined;
  const tip = off ? disabledReason : shortcut ? `${label} · ${shortcut}` : label;
  return (
    <Tooltip label={tip} align={tooltipAlign} side={tooltipSide} id={reasonId}>
      <button
        type={type}
        className={cx("ui-icon-button", className)}
        aria-label={label}
        {...rest}
        {...(off && { "aria-disabled": true, "aria-describedby": reasonId })}
        onClick={(event: MouseEvent<HTMLButtonElement>) => {
          if (off) event.preventDefault();
          else onClick?.(event);
        }}
      >
        <Icon name={icon} />
      </button>
    </Tooltip>
  );
}
