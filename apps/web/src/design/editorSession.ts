import { createStore } from "../lib/store";
import type { Editable } from "./fixes";
import { commit, type History } from "./history";

// Create unmounts while the person visits another page; its edits and their undo stay for the tab.
export const editorSession = createStore<History<Editable> | undefined>(undefined);

/** A change made outside Create, such as a fix from the batch, lands in the history Create will reopen. */
export function commitOutsideEditor(recipe: (state: Editable) => Editable): void {
  const history = editorSession.get();
  if (history) {
    editorSession.set(commit(history, recipe(history.present), { key: undefined, at: 0 }));
  }
}
