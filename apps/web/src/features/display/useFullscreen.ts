import { useEffect } from "react";

type FullscreenDocument = Pick<
  Document,
  | "fullscreenEnabled"
  | "fullscreenElement"
  | "exitFullscreen"
  | "addEventListener"
  | "removeEventListener"
>;

/**
 * Puts `page` in fullscreen and returns the release. Leaving fullscreen by other means calls
 * `onExit`; releasing before the request settles still leaves fullscreen.
 */
export function holdFullscreen(
  doc: FullscreenDocument,
  page: Element,
  onExit: () => void,
): () => void {
  if (!doc.fullscreenEnabled) return () => undefined;
  let entered = false;
  let released = false;
  const exit = () => {
    if (doc.fullscreenElement === page) void doc.exitFullscreen();
  };
  const onChange = () => {
    if (entered && doc.fullscreenElement !== page) onExit();
  };
  doc.addEventListener("fullscreenchange", onChange);
  page.requestFullscreen({ navigationUI: "hide" }).then(
    () => {
      if (released) exit();
      else entered = true;
    },
    // iPhone Safari and embedded views refuse; the dialog already fills the viewport.
    () => undefined,
  );
  return () => {
    released = true;
    doc.removeEventListener("fullscreenchange", onChange);
    if (entered) exit();
  };
}

/** The page goes fullscreen while `active`; leaving it (Escape, the system back) calls `onExit`. */
export function useFullscreen(active: boolean, onExit: () => void): void {
  useEffect(() => {
    if (!active) return;
    // Chrome refuses fullscreen on a modal <dialog> itself, so the whole page goes instead.
    return holdFullscreen(document, document.documentElement, onExit);
  }, [active, onExit]);
}
