import { type RefObject, useEffect, useEffectEvent } from "react";

export type DismissCause = "outside" | "escape";

/**
 * Calls `onDismiss` while `open` on a press outside every ref, and with `closeOnEscape`, on an Escape
 * nothing nearer handled. A list inside a dialog handles its own Escape, so it can stop the event.
 */
export function useDismiss(
  open: boolean,
  inside: readonly RefObject<Element | null>[],
  onDismiss: (cause: DismissCause) => void,
  { closeOnEscape = false }: { readonly closeOnEscape?: boolean } = {},
): void {
  const pressed = useEffectEvent((event: PointerEvent) => {
    const { target } = event;
    if (!(target instanceof Node)) return;
    if (inside.some((ref) => ref.current?.contains(target))) return;
    onDismiss("outside");
  });
  const keyed = useEffectEvent((event: KeyboardEvent) => {
    if (event.key === "Escape" && !event.defaultPrevented) onDismiss("escape");
  });

  useEffect(() => {
    if (!open) return;
    addEventListener("pointerdown", pressed);
    if (closeOnEscape) addEventListener("keydown", keyed);
    return () => {
      removeEventListener("pointerdown", pressed);
      removeEventListener("keydown", keyed);
    };
  }, [open, closeOnEscape]);
}
