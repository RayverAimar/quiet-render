import {
  type KeyboardEvent,
  type MouseEvent,
  type RefObject,
  type SyntheticEvent,
  useEffect,
  useRef,
} from "react";
import { tabbables, wrapTab } from "./focus";

interface ModalBindings {
  readonly ref: RefObject<HTMLDialogElement | null>;
  readonly onCancel: (event: SyntheticEvent) => void;
  readonly onClick: (event: MouseEvent) => void;
  readonly onKeyDown: (event: KeyboardEvent) => void;
  readonly "aria-modal": true;
}

/**
 * A native `<dialog>` driven by `open`. Focus starts on `[data-autofocus]`, else the first control
 * in `[data-focus-start]`, wraps at either end, and returns to the opener on close or unmount.
 */
export function useModal(open: boolean, onClose: () => void): ModalBindings {
  const ref = useRef<HTMLDialogElement>(null);
  const opener = useRef<Element | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      opener.current = document.activeElement;
      dialog.showModal();
      // React's autoFocus runs before the dialog is shown, so a field asks with this attribute.
      const start = dialog.querySelector("[data-focus-start]");
      (
        dialog.querySelector<HTMLElement>("[data-autofocus]") ??
        (start && tabbables(start)[0])
      )?.focus();
    } else if (!open && dialog.open) {
      opener.current = null;
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = ref.current;
    return () => {
      // Removed while open, the dialog never runs close(), whose focus return the browser owns.
      const target = opener.current;
      if (dialog?.isConnected || !(target instanceof HTMLElement)) return;
      // After the key that closed it: an Enter still on its way would press the opener.
      setTimeout(() => {
        const lost = document.activeElement === null || document.activeElement === document.body;
        if (lost && target.isConnected) target.focus();
      });
    };
  }, []);

  return {
    ref,
    onCancel(event) {
      // The parent owns the state; without this Escape would close it behind its back.
      event.preventDefault();
      onClose();
    },
    onClick(event) {
      if (event.target === ref.current) onClose();
    },
    onKeyDown(event) {
      const dialog = ref.current;
      if (event.key !== "Tab" || event.defaultPrevented || !dialog) return;
      const stops = tabbables(dialog);
      const active = document.activeElement;
      const current = active instanceof HTMLElement ? stops.indexOf(active) : -1;
      const next = stops[wrapTab(stops.length, current, event.shiftKey) ?? -1];
      if (!next) return;
      event.preventDefault();
      next.focus();
    },
    "aria-modal": true,
  };
}
