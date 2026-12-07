import type { ReactNode } from "react";
import { cx } from "../lib/cx";
import "./Tooltip.css";

interface TooltipProps {
  readonly label: string;
  readonly side?: "top" | "bottom";
  /** `end` keeps the bubble inside the viewport for controls near the right edge. */
  readonly align?: "center" | "end";
  readonly children: ReactNode;
}

/** A visual hint for pointer and keyboard users; the wrapped control must name itself. */
export function Tooltip({ label, side = "bottom", align = "center", children }: TooltipProps) {
  return (
    <span className="ui-tooltip">
      {children}
      <span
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
