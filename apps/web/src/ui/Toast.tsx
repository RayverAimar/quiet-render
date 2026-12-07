import { type FocusEvent, type KeyboardEvent, useEffect, useRef, useState } from "react";
import { createStore, useStore } from "../lib/store";
import { Button } from "./Button";
import { enqueue, leavePage } from "./toastQueue";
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

const DURATION_MS = 5000;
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
    sticky ? null : undoable ? UNDO_DURATION_MS : DURATION_MS,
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
    if (event.key === "Escape" && !sticky) close();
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
            <Button variant="ghost" size="sm" className="ui-toast__button" onClick={close}>
              {entry.dismissLabel}
            </Button>
          )}
          {action && (
            <Button
              size="sm"
              className="ui-toast__button ui-toast__button--main"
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

  return (
    <ul ref={list} className="ui-toaster" aria-live="polite" aria-label={label}>
      {entries.map((entry) => (
        <ToastItem key={entry.id} entry={entry} />
      ))}
    </ul>
  );
}
