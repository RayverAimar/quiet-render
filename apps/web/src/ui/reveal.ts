import type { FocusEvent } from "react";

// Chrome leaves a partly visible element where it is on focus; a hidden radio reveals its label.
export function revealOnFocus(event: FocusEvent<HTMLElement>): void {
  const target = event.currentTarget;
  (target.closest("label") ?? target).scrollIntoView({ block: "nearest", inline: "nearest" });
}
