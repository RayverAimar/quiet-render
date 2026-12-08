import type { FocusEvent } from "react";

// Chrome leaves a partly visible element where it is on focus; a hidden radio reveals its label.
export function revealOnFocus(event: FocusEvent<HTMLElement>): void {
  const target = event.currentTarget;
  (target.closest("label") ?? target).scrollIntoView({ block: "nearest", inline: "nearest" });
}

// Inside a short scroller the browser shows the control but not its label above it.
export function revealField(event: FocusEvent<HTMLElement>): void {
  if (!(event.target instanceof HTMLElement)) return;
  const field = event.target.closest(".ui-field, label") ?? event.target;
  if (event.currentTarget.contains(field)) field.scrollIntoView({ block: "nearest" });
}
