import { useCallback, useEffect, useMemo, useState } from "react";
import { buildContent, type Content } from "../../../content/build";
import { CONTENT } from "../../../content/registry";
import { rememberStore } from "../../../content/remember";
import type { ContentSpec, ContentType, Draft } from "../../../content/spec";
import {
  CONTENT_KEY,
  type ContentState,
  restoreContent,
  selectType,
  setField,
  storableContent,
} from "../../../content/state";
import { editorInbox } from "../../../lib/editorInbox";
import { createStore, readStoredJson, useStore, writeStorage } from "../../../lib/store";
import { contentFromPayload } from "./fromPayload";

// Kept in memory only, so content that is not remembered survives a visit to another page.
const session = createStore<ContentState | undefined>(undefined);

function readContent(): ContentState {
  return (
    session.get() ??
    restoreContent(rememberStore.get() === "yes" ? readStoredJson(CONTENT_KEY) : undefined)
  );
}

export interface ContentEditor {
  readonly state: ContentState;
  readonly spec: ContentSpec;
  readonly draft: Draft;
  readonly content: Content;
  selectType(type: ContentType): void;
  setField(key: string, value: string | boolean): void;
  replace(state: ContentState): void;
  /** Whether the content is kept on this device between visits; off unless the person opts in. */
  readonly remembered: boolean;
  setRemembered(remembered: boolean): void;
}

export function useContent(): ContentEditor {
  const remembered = useStore(rememberStore) === "yes";
  const [state, setState] = useState<ContentState>(() => {
    const incoming = editorInbox.get();
    return incoming === undefined ? readContent() : contentFromPayload(incoming);
  });
  useEffect(() => session.set(state), [state]);

  // Cleared after mount, not in the initializer, which StrictMode runs twice.
  useEffect(() => editorInbox.set(undefined), []);

  useEffect(() => {
    writeStorage(CONTENT_KEY, remembered ? JSON.stringify(storableContent(state)) : null);
  }, [remembered, state]);

  const spec = CONTENT[state.type];
  const draft = state.drafts[state.type];
  const content = useMemo(() => buildContent(spec, draft), [spec, draft]);

  return {
    state,
    spec,
    draft,
    content,
    remembered,
    selectType: useCallback((type) => setState((current) => selectType(current, type)), []),
    setField: useCallback((key, value) => setState((current) => setField(current, key, value)), []),
    replace: setState,
    setRemembered: useCallback((next) => rememberStore.set(next ? "yes" : "no"), []),
  };
}
