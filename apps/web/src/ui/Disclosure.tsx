import { type ReactNode, useId } from "react";
import { cx } from "../lib/cx";
import { Collapse } from "./Collapse";
import "./Disclosure.css";

interface DisclosureProps {
  readonly label: string;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  /** `link` is a quiet text toggle; `pill` a soft button that heads a group of fields. */
  readonly variant?: "link" | "pill";
  readonly className?: string;
  readonly children: ReactNode;
}

/** A toggle that folds what follows it, opening and closing with the same motion as `Collapse`. */
export function Disclosure({
  label,
  open,
  onOpenChange,
  variant = "link",
  className,
  children,
}: DisclosureProps) {
  const id = useId();
  return (
    <div className={cx("ui-disclosure", className)} data-open={open}>
      <button
        type="button"
        className={`ui-disclosure__toggle ui-disclosure__toggle--${variant}`}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => onOpenChange(!open)}
      >
        {label}
      </button>
      <Collapse id={id} open={open}>
        {children}
      </Collapse>
    </div>
  );
}
