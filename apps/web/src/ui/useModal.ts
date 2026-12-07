import {
  type MouseEvent,
  type RefObject,
  type SyntheticEvent,
  useEffect,
  useRef,
  useState,
} from "react";

interface ModalBindings {
  readonly ref: RefObject<HTMLDialogElement | null>;
  readonly onCancel: (event: SyntheticEvent) => void;
  readonly onClick: (event: MouseEvent) => void;
}

/**
 * Drives a native `<dialog>` from an `open` prop: the browser supplies the focus trap, Escape,
 * the inert page and the backdrop; a tap on the backdrop closes it. Focus starts on the element
 * marked `data-autofocus`, if any, and goes back to the opener when the dialog closes or unmounts.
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
      dialog.querySelector<HTMLElement>("[data-autofocus]")?.focus();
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
  };
}

/**
 * True while `open` and until the element's closing transition ends, so a closed overlay keeps
 * no live content mounted yet does not go blank while it fades. Call it after `useModal`.
 */
export function usePresence(open: boolean, ref: RefObject<HTMLElement | null>): boolean {
  const [present, setPresent] = useState(open);
  if (open && !present) setPresent(true);

  useEffect(() => {
    if (open) return;
    let current = true;
    const fading = ref.current?.getAnimations() ?? [];
    void Promise.allSettled(fading.map((animation) => animation.finished)).then(() => {
      if (current) setPresent(false);
    });
    return () => {
      current = false;
    };
  }, [open, ref]);

  return open || present;
}
