import { useState } from "react";
import { hrefFor } from "../../../app/router";
import { useT } from "../../../i18n/locale";
import { Menu, type MenuItem } from "../../../ui";
import { useDesignActions } from "../../saved/useLibrary";
import type { CurrentDesign } from "../../share/createState";
import { ShareDialog } from "../../share/ShareDialog";
import type { SharedContent } from "../../share/shared";
import { useEditor } from "../editor/useEditor";
import messages from "../messages";

type Action = "save" | "share" | "batch" | "read";

interface EditorActionsProps {
  /** What is typed in the editor; the share link offers it, off by default. */
  readonly content: SharedContent | undefined;
}

/** The ways out of the editor that carry the design along. */
export function EditorActions({ content }: EditorActionsProps) {
  const t = useT();
  const { design, logo } = useEditor();
  const { save } = useDesignActions();
  const [sharing, setSharing] = useState<CurrentDesign>();
  const current: CurrentDesign = logo ? { design, logo } : { design };

  const items: MenuItem<Action>[] = [
    { id: "save", label: t(messages.keys.saveDesign), icon: "bookmark" },
    { id: "share", label: t(messages.keys.shareDesign), icon: "link" },
    { id: "batch", label: t(messages.keys.batch), icon: "stack" },
    { id: "read", label: t(messages.keys.read), icon: "scan" },
  ];

  function onSelect(action: Action): void {
    if (action === "save") save(current, true);
    else if (action === "share") setSharing(current);
    else location.assign(hrefFor(action === "batch" ? "/batch" : "/read"));
  }

  return (
    <>
      <Menu
        label={t(messages.keys.moreActions)}
        icon="more"
        variant="ghost"
        items={items}
        onSelect={onSelect}
      />
      {sharing && (
        <ShareDialog
          source={sharing}
          offerContent={content !== undefined}
          content={content}
          onClose={() => setSharing(undefined)}
        />
      )}
    </>
  );
}
