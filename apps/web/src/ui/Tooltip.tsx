import type { ReactNode } from "react";
import { cx } from "../lib/cx";
import "./Tooltip.css";

interface TooltipProps {
  readonly label: string;
  readonly side?: "top" | "bottom";
  /** `end` keeps the bubble inside the viewport for controls near the right edge. */
  readonly align?: "center" | "end";
  /** Lets the wrapped control point `aria-describedby` at the bubble. */
  readonly id?: string | undefined;
  /** Stretches over the container, for a block control. */
  readonly block?: boolean;
  readonly children: ReactNode;
}

/** A visual hint for pointer and keyboard users; the wrapped control must name itself. */
export function Tooltip({
  label,
  side = "bottom",
  align = "center",
  id,
  block = false,
  children,
}: TooltipProps) {
  return (
    <span className={cx("ui-tooltip", block && "ui-tooltip--block")}>
      {children}
      <span
        id={id}
        className={cx(
          "ui-tooltip__bubble",
          `ui-tooltip__bubble--${side}`,
          `ui-tooltip__bubble--${align}`,
        )}
        aria-hidden="true"
      >
        {label}
      </span>
    </span>
  );
}
