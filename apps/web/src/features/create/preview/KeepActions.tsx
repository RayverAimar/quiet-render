import type { Design } from "@quiet-render/render";
import { useState } from "react";
import { hrefFor } from "../../../app/router";
import type { CurrentDesign } from "../../../design/persistence";
import { useT } from "../../../i18n/locale";
import { Button, showToast } from "../../../ui";
import savedMessages from "../../saved/messages";
import { SaveDialog } from "../../saved/SaveDialog";
import { ShareDialog } from "../../share/ShareDialog";
import type { SharedContent } from "../../share/shared";
import { useEditor } from "../editor/useEditor";
import messages from "../messages";
import "./preview.css";

interface KeepActionsProps {
  /** What is typed in the editor; the share link offers it, off by default. */
  readonly content: SharedContent | undefined;
}

/** The two ways to keep a design: on this device, or as a link for someone else. */
export function KeepActions({ content }: KeepActionsProps) {
  const t = useT();
  const { design, logo } = useEditor();
  const [sharing, setSharing] = useState<CurrentDesign>();
  const [saving, setSaving] = useState(false);
  // Saving the same design and content twice would only make an identical copy.
  const [savedDesign, setSavedDesign] = useState<{
    readonly design: Design;
    readonly content: SharedContent | undefined;
  }>();
  const saved = savedDesign?.design === design && savedDesign.content === content;
  const current: CurrentDesign = logo ? { design, logo } : { design };
  return (
    <div className="create-keep">
      <Button
        variant="ghost"
        size="sm"
        icon={saved ? "check" : "bookmark"}
        onClick={() => {
          if (saved) {
            showToast({ message: t(messages.keys.savedAlready), key: "saved" });
            return;
          }
          setSaving(true);
        }}
      >
        {t(saved ? messages.keys.savedDesign : messages.keys.saveDesign)}
      </Button>
      {saved && (
        <a className="saved-link" href={hrefFor("/saved")}>
          {t(savedMessages.keys.view)}
        </a>
      )}
      <Button variant="ghost" size="sm" icon="link" onClick={() => setSharing(current)}>
        {t(messages.keys.shareDesign)}
      </Button>
      {saving && (
        <SaveDialog
          source={current}
          content={content}
          fromEditor
          onSaved={() => setSavedDesign({ design, content })}
          onClose={() => setSaving(false)}
        />
      )}
      {sharing && (
        <ShareDialog
          source={sharing}
          offerContent={content !== undefined}
          content={content}
          onClose={() => setSharing(undefined)}
        />
      )}
    </div>
  );
}
