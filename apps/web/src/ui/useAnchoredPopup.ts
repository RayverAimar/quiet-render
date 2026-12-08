import { type RefObject, useLayoutEffect } from "react";
import { place, visibleBounds } from "./placement";

const GAP = 6;
const MAX_HEIGHT = 320;

interface AnchoredPopup {
  readonly popup: RefObject<HTMLElement | null>;
  readonly anchor: RefObject<HTMLElement | null>;
  readonly open: boolean;
  /** Laid out by its stylesheet as a sheet instead of beside the anchor. */
  readonly asSheet: boolean;
  /** Runs once the popup is in the top layer. */
  readonly onShown?: () => void;
  /** Changes whenever the content's height may have changed, so it is placed again. */
  readonly contentKey?: unknown;
}

/** Shows a `popover="manual"` element below its anchor, or above when only there it fits. */
export function useAnchoredPopup({
  popup,
  anchor,
  open,
  asSheet,
  onShown,
  contentKey,
}: AnchoredPopup): void {
  // biome-ignore lint/correctness/useExhaustiveDependencies: contentKey is a trigger to place it again
  useLayoutEffect(() => {
    const element = popup.current;
    const target = anchor.current;
    if (!element || !target) return;
    if (!open) {
      if (element.matches(":popover-open")) element.hidePopover();
      return;
    }
    if (!element.matches(":popover-open")) element.showPopover();
    onShown?.();
    if (asSheet) {
      for (const property of ["top", "left", "minWidth", "maxHeight"] as const) {
        element.style[property] = "";
      }
      return;
    }
    function measure(): void {
      if (!element || !target) return;
      const rect = target.getBoundingClientRect();
      const bounds = visibleBounds();
      element.style.minWidth = `${rect.width}px`;
      const room = Math.max(rect.top - bounds.top, bounds.bottom - rect.bottom) - 2 * GAP;
      element.style.maxHeight = `${Math.min(MAX_HEIGHT, room)}px`;
      const { offsetWidth, offsetHeight } = element;
      const { side, shift } = place(rect, offsetWidth, offsetHeight, "bottom", bounds, "start");
      element.style.left = `${rect.left + shift}px`;
      element.style.top = `${side === "bottom" ? rect.bottom + GAP : rect.top - GAP - offsetHeight}px`;
    }
    measure();
    addEventListener("resize", measure);
    addEventListener("scroll", measure, true);
    return () => {
      removeEventListener("resize", measure);
      removeEventListener("scroll", measure, true);
    };
  }, [open, asSheet, contentKey]);
}
