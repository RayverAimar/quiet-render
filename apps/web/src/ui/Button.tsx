import { type ButtonHTMLAttributes, type MouseEvent, type Ref, useId } from "react";
import { cx } from "../lib/cx";
import { Icon, type IconName } from "./Icon";
import { Tooltip } from "./Tooltip";
import "./Button.css";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** `soft` sits on the ground as a white pill; `ink` is a strong action that is not the main one. */
  readonly variant?: "primary" | "secondary" | "soft" | "ink" | "ghost";
  readonly size?: "sm" | "md" | "lg";
  readonly icon?: IconName;
  /** Fills the width of its container. */
  readonly block?: boolean;
  /** Turns the button off and says why, as a tooltip and its accessible description; it stays focusable. */
  readonly disabledReason?: string | undefined;
  readonly tooltipAlign?: "center" | "end";
  readonly tooltipSide?: "top" | "bottom";
  /** Runs when a button off for a `disabledReason` is pressed, e.g. to say why where there is no hover. */
  readonly onBlockedTap?: () => void;
  readonly ref?: Ref<HTMLButtonElement> | undefined;
}

export function Button({
  variant = "secondary",
  size = "md",
  icon,
  block = false,
  type = "button",
  disabledReason,
  tooltipAlign = "center",
  tooltipSide = "top",
  className,
  children,
  onClick,
  onBlockedTap,
  ...rest
}: ButtonProps) {
  const reasonId = useId();
  const off = disabledReason !== undefined;
  const button = (
    <button
      type={type}
      className={cx(
        "ui-button",
        `ui-button--${variant}`,
        size !== "md" && `ui-button--${size}`,
        block && "ui-button--block",
        icon && "ui-button--with-icon",
        className,
      )}
      {...rest}
      {...(off && { "aria-disabled": true, "aria-describedby": reasonId })}
      onClick={(event: MouseEvent<HTMLButtonElement>) => {
        if (!off) onClick?.(event);
        else {
          event.preventDefault();
          onBlockedTap?.();
        }
      }}
    >
      {icon && <Icon name={icon} size={size === "sm" ? 16 : 18} />}
      {children}
    </button>
  );
  return off ? (
    <Tooltip
      label={disabledReason}
      id={reasonId}
      side={tooltipSide}
      align={tooltipAlign}
      block={block}
    >
      {button}
    </Tooltip>
  ) : (
    button
  );
}
