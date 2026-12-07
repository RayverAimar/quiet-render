import type { ReactNode } from "react";
import { cx } from "../lib/cx";
import "./ActionGroup.css";

interface ActionGroupProps {
  /** Primary action first: on a phone the buttons stack full width in this order. */
  readonly children: ReactNode;
  /** Where the row sits once there is room for one. */
  readonly align?: "start" | "end";
  readonly className?: string;
}

export function ActionGroup({ children, align = "start", className }: ActionGroupProps) {
  return (
    <div className={cx("ui-actions", align === "end" && "ui-actions--end", className)}>
      {children}
    </div>
  );
}
