import { createPersistentStore, readStoredJson } from "../lib/store";
import type { ContentType, Draft } from "./spec";
import { CONTENT_KEY, REMEMBER_KEY, restoreContent, storableContent } from "./state";

type Remember = "yes" | "no";

/** Whether the content is kept on this device between visits; off unless the person opts in. */
export const rememberStore = createPersistentStore<Remember>(
  REMEMBER_KEY,
  (raw) => (raw === "yes" || raw === "no" ? raw : undefined),
  () => "no",
);

/** The content open in Create, only when the person chose to keep it on this device. */
export function readRememberedContent():
  | { readonly type: ContentType; readonly draft: Draft }
  | undefined {
  if (rememberStore.get() !== "yes") return undefined;
  const stored = readStoredJson(CONTENT_KEY);
  if (stored === undefined) return undefined;
  const state = storableContent(restoreContent(stored));
  return { type: state.type, draft: state.drafts[state.type] };
}
