import { type FormEvent, useId, useState } from "react";
import { CONTENT } from "../../content/registry";
import { fileTitle } from "../../content/spec";
import type { CurrentDesign } from "../../design/persistence";
import { useT } from "../../i18n/locale";
import { app } from "../../i18n/messages/app";
import { useStore } from "../../lib/store";
import { Button, Dialog, Notice, TextField } from "../../ui";
import { type SharedContent, shareableContent } from "../share/shared";
import { cleanName, MAX_NAME_LENGTH } from "./designFile";
import { library } from "./library";
import messages from "./messages";
import { useDesignActions } from "./useLibrary";
import "./saved.css";

interface SaveDialogProps {
  readonly source: CurrentDesign;
  /** What is typed in Create; saving it too is a choice, never the default. */
  readonly content?: SharedContent | undefined;
  /** Adds a way to the library to the confirmation. */
  readonly fromEditor?: boolean;
  readonly onSaved?: () => void;
  readonly onClose: () => void;
}

function suggestedName(content: SharedContent | undefined): string {
  return (content && cleanName(fileTitle(CONTENT[content.type], content.draft))) ?? "";
}

export function SaveDialog({
  source,
  content: given,
  fromEditor = false,
  onSaved,
  onClose,
}: SaveDialogProps) {
  const t = useT();
  const formId = useId();
  const { save } = useDesignActions();
  const current = useStore(library);
  const count = current.status === "ready" ? current.designs.length : 0;
  const content = shareableContent(given);
  const [value, setValue] = useState(
    () => suggestedName(content) || t(messages.keys.defaultName, { count: count + 1 }),
  );
  const [tried, setTried] = useState(false);
  const name = cleanName(value);
  const hasSecret =
    content !== undefined &&
    CONTENT[content.type].fields.some((field) => field.kind === "password");

  function keep(withContent: boolean): void {
    if (!name) {
      setTried(true);
      return;
    }
    save(withContent ? { ...source, content } : source, { name, fromEditor });
    onSaved?.();
    onClose();
  }

  function submit(event: FormEvent): void {
    event.preventDefault();
    keep(false);
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={t(messages.keys.saveTitle)}
      closeLabel={t(app.keys.close)}
      actions={
        <>
          <Button variant={content ? "secondary" : "primary"} type="submit" form={formId}>
            {t(messages.keys.saveDesignOnly)}
          </Button>
          {content && (
            <Button variant="primary" onClick={() => keep(true)}>
              {t(messages.keys.saveWithContent)}
            </Button>
          )}
        </>
      }
    >
      <form id={formId} onSubmit={submit} className="saved-save">
        <Notice tone="info">
          {t(content ? messages.keys.saveStyleOnly : messages.keys.saveStyleOnlyNoContent)}
        </Notice>
        <TextField
          label={t(messages.keys.saveNameLabel)}
          value={value}
          onValueChange={(next) => {
            setValue(next);
            setTried(false);
          }}
          error={tried && !name ? t(messages.keys.nameRequired) : undefined}
          maxLength={MAX_NAME_LENGTH}
          autoComplete="off"
          data-autofocus
        />
        {content && <p className="saved-save__note">{t(messages.keys.saveContentKept)}</p>}
        {hasSecret && <p className="saved-save__note">{t(messages.keys.saveSecretNote)}</p>}
      </form>
    </Dialog>
  );
}
