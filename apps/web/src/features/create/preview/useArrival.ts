import { useEffect, useState } from "react";
import type { MessageKey } from "../../../i18n/define";
import { useStore } from "../../../lib/store";
import { openedInbox } from "../../share/arrival";
import { withDraft } from "../content/state";
import type { ContentEditor } from "../content/useContent";
import { registerLogo } from "../editor/logoAssets";
import type { Editor } from "../editor/useEditor";

/** A design just opened into Create, with the way back to what was there before. */
export interface Arrival {
  readonly notice: MessageKey;
  readonly undo: () => void;
}

/** Applies a design opened elsewhere as one undoable edit; it is shown until undone or dismissed. */
export function useArrival(
  editor: Editor,
  content: ContentEditor,
): readonly [Arrival | undefined, () => void] {
  const opened = useStore(openedInbox);
  const [arrival, setArrival] = useState<Arrival>();

  useEffect(() => {
    // StrictMode runs effects twice; only the first run takes the design out of the inbox.
    if (!opened || openedInbox.get() !== opened) return;
    openedInbox.set(undefined);
    const { design, logo } = opened.source;
    if (design.logo && logo) registerLogo(logo, design.logo.assetId);
    const next = design.logo && !logo ? { ...design, logo: null } : design;
    const before = {
      design: editor.design,
      content: content.state,
      remembered: content.remembered,
    };
    const shared = opened.content;

    editor.change(() => next);
    if (shared) {
      content.replace(withDraft(content.state, shared.type, shared.draft));
      content.setRemembered(true);
    }
    setArrival({
      notice: opened.notice,
      undo: () => {
        editor.change(() => before.design);
        if (!shared) return;
        content.replace(before.content);
        content.setRemembered(before.remembered);
      },
    });
  }, [opened, editor, content]);

  return [arrival, () => setArrival(undefined)];
}
