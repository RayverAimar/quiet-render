import { useEffect } from "react";
import { tabbables } from "../ui";

interface Control {
  readonly tagName: string;
  readonly className: string;
}

/**
 * The control to take over from `lost`: one built the same way (it was re-rendered), else the
 * first one after the place it left, else the last one before it.
 */
export function pickReplacement<T extends Control>(
  lost: Control,
  candidates: readonly T[],
  isAfter: (candidate: T) => boolean = () => true,
): T | undefined {
  return (
    candidates.find(
      (candidate) => candidate.tagName === lost.tagName && candidate.className === lost.className,
    ) ??
    candidates.find(isAfter) ??
    candidates.at(-1)
  );
}

function ancestors(element: Element): Element[] {
  const chain: Element[] = [];
  for (let node = element.parentElement; node; node = node.parentElement) chain.push(node);
  return chain;
}

function focusable(element: HTMLElement): boolean {
  return element.isConnected && !element.matches(":disabled") && element.checkVisibility();
}

/**
 * Keeps keyboard focus off the bare page: when the focused control is removed, replaced or
 * hidden, focus moves to its stand-in nearby; when it is only turned off for a moment, focus
 * comes back as it turns on again.
 */
// How long a control may take to reappear where the focused one left, e.g. the verdict re-checking.
const SETTLE_MS = 1500;

export function useFocusKeeper(): void {
  useEffect(() => {
    let last: HTMLElement | undefined;
    let chain: Element[] = [];
    let paused = false;
    let frame = 0;
    // Where the removed subtree holding the focused control used to sit.
    let gap: { parent: Node; previous: Node | null } | undefined;
    let until = 0;
    let timer = 0;

    function onFocusIn(event: FocusEvent): void {
      if (!(event.target instanceof HTMLElement)) return;
      last = event.target;
      chain = ancestors(last);
      paused = false;
      gap = undefined;
      until = 0;
      clearTimeout(timer);
    }

    // A press on the bare page leaves focus there on purpose.
    function onPointerDown(): void {
      last = undefined;
    }

    function restore(): void {
      frame = 0;
      if (!last) return;
      // Chrome drops focus from a control as it turns off, a frame or so later.
      if (last.isConnected && last.matches(":disabled")) {
        paused = true;
        return;
      }
      const active = document.activeElement;
      if (active !== null && active !== document.body) return;
      if (focusable(last)) {
        if (paused) last.focus();
        paused = false;
        return;
      }
      // A modal removed while holding focus hands it back to its opener (useModal).
      if (chain.some((element) => element instanceof HTMLDialogElement && !element.isConnected))
        return;
      const home = chain.find((element) => element.isConnected);
      if (home && tabbables(home).length === 0) {
        if (until === 0) {
          until = performance.now() + SETTLE_MS;
          timer = window.setTimeout(restore, SETTLE_MS);
        }
        if (performance.now() < until) return;
      }
      const left = gap;
      const isAfter = (candidate: Node): boolean => {
        if (!left) return true;
        const { parent, previous } = left;
        if (previous?.isConnected)
          return (
            !previous.contains(candidate) &&
            (previous.compareDocumentPosition(candidate) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
          );
        return (parent.compareDocumentPosition(candidate) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
      };
      for (const element of chain) {
        if (!element.isConnected) continue;
        const next = pickReplacement(last, tabbables(element), isAfter);
        if (next) {
          next.focus();
          return;
        }
      }
    }

    const observer = new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.removedNodes) {
          if (last && (node === last || node.contains(last))) {
            gap = { parent: record.target, previous: record.previousSibling };
          }
        }
      }
      if (!frame) frame = requestAnimationFrame(restore);
    });
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["disabled", "hidden", "inert", "class", "open"],
    });
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("pointerdown", onPointerDown, true);
    return () => {
      observer.disconnect();
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("pointerdown", onPointerDown, true);
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, []);
}
