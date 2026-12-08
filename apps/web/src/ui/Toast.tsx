import {
  type FocusEvent,
  type KeyboardEvent,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { createStore, useStore } from "../lib/store";
import { Button } from "./Button";
import { enqueue, leavePage } from "./toastQueue";
import { useModalHost } from "./useModalHost";
import "./Toast.css";

interface ToastAction {
  readonly label: string;
  readonly run: () => void;
}

export interface ToastOptions {
  readonly message: string;
  readonly action?: ToastAction;
  /** A second, quiet button that only closes the toast. */
  readonly dismissLabel?: string;
  /** Stays until acted on; for messages that need a decision. */
  readonly sticky?: boolean;
  /** Stays longer, so there is time to take back what just happened. */
  readonly undoable?: boolean;
  /** A new toast with the same key replaces the one showing. */
  readonly key?: string;
}

interface ToastEntry extends ToastOptions {
  readonly id: number;
}

const DURATION_MS = 6000;
const ACTION_DURATION_MS = 8000;
const UNDO_DURATION_MS = 12000;
const JUMP_KEY = "F8";

const toasts = createStore<readonly ToastEntry[]>([]);
let nextId = 1;

function remove(id: number): void {
  toasts.set(toasts.get().filter((entry) => entry.id !== id));
}

/** Callable from anywhere, components or not. */
export function showToast(options: ToastOptions): void {
  toasts.set(enqueue(toasts.get(), { ...options, id: nextId++ }));
}

/** Counts down only while `running`, keeping the time already spent. */
function useCountdown(ms: number | null, running: boolean, onDone: () => void): void {
  const left = useRef(ms ?? 0);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    if (ms === null || !running) return;
    const started = performance.now();
    const timer = setTimeout(() => done.current(), left.current);
    return () => {
      clearTimeout(timer);
      left.current -= performance.now() - started;
    };
  }, [ms, running]);
}

function ToastItem({ entry }: { readonly entry: ToastEntry }) {
  const { id, sticky = false, undoable = false, action } = entry;
  const root = useRef<HTMLLIElement>(null);
  const origin = useRef<HTMLElement | null>(null);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);

  // A toast that leaves while focused would drop focus on <body>.
  function close(): void {
    if (root.current?.contains(document.activeElement)) {
      const back = origin.current?.isConnected ? origin.current : document.querySelector("main");
      back?.focus();
    }
    remove(id);
  }

  useCountdown(
    sticky ? null : undoable ? UNDO_DURATION_MS : action ? ACTION_DURATION_MS : DURATION_MS,
    !hovered && !focused,
    close,
  );

  function onFocus(event: FocusEvent): void {
    if (!focused && event.relatedTarget instanceof HTMLElement)
      origin.current = event.relatedTarget;
    setFocused(true);
  }

  function onBlur(event: FocusEvent): void {
    if (!root.current?.contains(event.relatedTarget as Node | null)) setFocused(false);
  }

  function onKeyDown(event: KeyboardEvent): void {
    if (event.key !== "Escape" || sticky) return;
    // Inside a modal, the same press would also close the dialog.
    event.preventDefault();
    close();
  }

  return (
    <li
      ref={root}
      className="ui-toast"
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={onFocus}
      onBlur={onBlur}
      onKeyDown={onKeyDown}
    >
      <p className="ui-toast__message">{entry.message}</p>
      {(action || entry.dismissLabel) && (
        <div className="ui-toast__actions">
          {entry.dismissLabel && (
            <Button variant="ghost" size="sm" onClick={close}>
              {entry.dismissLabel}
            </Button>
          )}
          {action && (
            <Button
              size="sm"
              className="ui-toast__button--main"
              onClick={() => {
                close();
                action.run();
              }}
            >
              {action.label}
            </Button>
          )}
        </div>
      )}
    </li>
  );
}

const AVOID = "[data-toast-avoid]";

function overlaps(a: DOMRect, b: DOMRect): boolean {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}

/** What the person is working on right now: marked prompts and panels, and the focused control. */
function busyBoxes(): DOMRect[] {
  const busy = [...document.querySelectorAll(AVOID)];
  const active = document.activeElement;
  if (active && active !== document.body && !active.closest(".ui-toaster"))
    busy.push(active.closest(".ui-field") ?? active);
  return busy.map((element) => element.getBoundingClientRect());
}

/**
 * Toasts sit at the bottom unless they would cover something marked `data-toast-avoid` or the
 * focused control; then they move to the top, if that is clear. Over a modal they always stay at
 * the bottom: the page behind it is not what is being worked on.
 */
function useClearPlace(
  list: RefObject<HTMLElement | null>,
  count: number,
  host: HTMLElement,
): void {
  useLayoutEffect(() => {
    const element = list.current;
    if (!element || count === 0) return;
    if (host !== document.body) {
      element.setAttribute("data-place", "bottom");
      return;
    }
    let frame = 0;
    const place = () => {
      frame = 0;
      const busy = busyBoxes();
      const hits = (): boolean =>
        [...element.children].some((toast) => {
          const box = toast.getBoundingClientRect();
          return busy.some((other) => overlaps(box, other));
        });
      element.setAttribute("data-place", "bottom");
      if (!hits()) return;
      element.setAttribute("data-place", "top");
      if (hits()) element.setAttribute("data-place", "bottom");
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(place);
    };
    place();
    addEventListener("scroll", schedule, { passive: true, capture: true });
    addEventListener("resize", schedule);
    addEventListener("focusin", schedule);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("scroll", schedule, { capture: true });
      removeEventListener("resize", schedule);
      removeEventListener("focusin", schedule);
    };
  }, [list, count, host]);
}

interface ToasterProps {
  /** Names the region; mention the F8 shortcut in it. */
  readonly label: string;
  /** The current page; leaving it drops the toasts whose action belonged to it. */
  readonly page: string;
}

/** Mount once, near the root. F8 jumps to the newest toast's buttons. */
export function Toaster({ label, page }: ToasterProps) {
  const entries = useStore(toasts);
  const list = useRef<HTMLUListElement>(null);
  const shownOn = useRef(page);
  const host = useModalHost();
  useClearPlace(list, entries.length, host);
  const showing = entries.length > 0;

  // biome-ignore lint/correctness/useExhaustiveDependencies: shown again, last, when it appears or moves into another dialog
  useLayoutEffect(() => {
    const element = list.current;
    if (!element || !showing) return;
    if (element.matches(":popover-open")) element.hidePopover();
    element.showPopover();
  }, [showing, host]);

  useEffect(() => {
    if (shownOn.current === page) return;
    shownOn.current = page;
    toasts.set(leavePage(toasts.get()));
  }, [page]);

  useEffect(() => {
    function onKeyDown(event: globalThis.KeyboardEvent): void {
      if (event.key !== JUMP_KEY) return;
      const button = list.current?.querySelector<HTMLElement>(".ui-toast:last-child button");
      if (!button) return;
      event.preventDefault();
      button.focus();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return createPortal(
    <ul ref={list} className="ui-toaster" popover="manual" aria-live="polite" aria-label={label}>
      {entries.map((entry) => (
        <ToastItem key={entry.id} entry={entry} />
      ))}
    </ul>,
    host,
  );
}
