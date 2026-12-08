import { type RefObject, useLayoutEffect } from "react";

// Below this many root ems of height, bars and sheets give their room to the content.
const SHORT_REM = 34;
// Below this, sheets drop their pinned footer and keep only a sliver of the code above them.
const TIGHT_REM = 26;

export type Shortness = "short" | "tight" | undefined;

export function shortness(height: number, rootFontPx: number): Shortness {
  if (height < TIGHT_REM * rootFontPx) return "tight";
  return height < SHORT_REM * rootFontPx ? "short" : undefined;
}

/**
 * Marks the root `data-short` ("short" or "tight") while the window is short for its text size:
 * 200% zoom, a large default font or a phone on its side. `watch` is an element sized in rem,
 * whose resize reports a change of text size that the window itself does not.
 */
export function useShortWindow(watch: RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    const root = document.documentElement;
    const measure = () => {
      const rem = Number.parseFloat(getComputedStyle(root).fontSize) || 16;
      const level = shortness(innerHeight, rem);
      if (level) root.setAttribute("data-short", level);
      else root.removeAttribute("data-short");
    };
    measure();
    const observer = new ResizeObserver(measure);
    if (watch.current) observer.observe(watch.current);
    addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      removeEventListener("resize", measure);
      root.removeAttribute("data-short");
    };
  }, [watch]);
}
