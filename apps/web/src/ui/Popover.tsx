import { type ReactNode, type RefObject, useEffect, useRef } from "react";
import { cx } from "../lib/cx";
import { useDismiss } from "./useDismiss";
import { usePresence } from "./usePresence";
import "./Popover.css";

interface PopoverProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly id: string;
  /** Names the card for assistive technology. */
  readonly label: string;
  /** The control that opens it; Escape returns focus there. */
  readonly anchor: RefObject<HTMLElement | null>;
  /** Where a press does not close it, e.g. the anchor and the action the card configures. */
  readonly within: RefObject<HTMLElement | null>;
  readonly className?: string;
  readonly children: ReactNode;
}

/**
 * A card that floats over the page beside its anchor, so opening it moves nothing. It does not
 * trap focus: Escape or a press outside closes it.
 */
export function Popover({
  open,
  onClose,
  id,
  label,
  anchor,
  within,
  className,
  children,
}: PopoverProps) {
  const ref = useRef<HTMLElement>(null);
  const present = usePresence(open, ref);

  useEffect(() => {
    if (open) ref.current?.scrollIntoView({ block: "nearest" });
  }, [open]);

  useDismiss(
    open,
    [ref, within],
    (cause) => {
      const active = document.activeElement;
      const refocus =
        cause === "escape" && (ref.current?.contains(active) || active === document.body);
      onClose();
      if (refocus) anchor.current?.focus();
    },
    { closeOnEscape: true },
  );

  if (!present) return null;
  return (
    <section
      ref={ref}
      id={id}
      aria-label={label}
      className={cx("ui-popover", className)}
      data-open={open}
    >
      {children}
    </section>
  );
}
