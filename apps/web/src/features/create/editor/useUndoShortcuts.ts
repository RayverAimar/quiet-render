import { useEffect } from "react";
import type { Editor } from "./useEditor";

const TEXT_ENTRY = "input:not([type=range], [type=color], [type=checkbox], [type=radio]), textarea";

/** Ctrl/Cmd+Z and Shift+Z (or Ctrl+Y), except while typing, where the field's own undo applies. */
export function useUndoShortcuts({ undo, redo }: Pick<Editor, "undo" | "redo">): void {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent): void {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      if (event.target instanceof Element && event.target.closest(TEXT_ENTRY)) return;
      const key = event.key.toLowerCase();
      if (key === "z" && !event.shiftKey) undo();
      else if ((key === "z" && event.shiftKey) || key === "y") redo();
      else return;
      event.preventDefault();
    }
    addEventListener("keydown", onKeyDown);
    return () => removeEventListener("keydown", onKeyDown);
  }, [undo, redo]);
}
