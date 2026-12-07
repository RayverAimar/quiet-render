import { type FormEvent, useId, useState } from "react";
import { useT } from "../../i18n/locale";
import { app } from "../../i18n/messages/app";
import { Button, Dialog, TextField } from "../../ui";
import { cleanName, MAX_NAME_LENGTH } from "./designFile";
import messages from "./messages";

interface RenameDialogProps {
  readonly name: string;
  readonly onRename: (name: string) => void;
  readonly onClose: () => void;
}

export function RenameDialog({ name, onRename, onClose }: RenameDialogProps) {
  const t = useT();
  const formId = useId();
  const [value, setValue] = useState(name);
  const cleaned = cleanName(value);

  function submit(event: FormEvent): void {
    event.preventDefault();
    if (!cleaned) return;
    onRename(cleaned);
    onClose();
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={t(messages.keys.renameTitle)}
      closeLabel={t(app.keys.close)}
      actions={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t(messages.keys.cancel)}
          </Button>
          <Button variant="primary" type="submit" form={formId} disabled={!cleaned}>
            {t(messages.keys.confirmRename)}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit}>
        <TextField
          label={t(messages.keys.nameLabel)}
          value={value}
          onValueChange={setValue}
          maxLength={MAX_NAME_LENGTH}
          autoComplete="off"
          data-autofocus
        />
      </form>
    </Dialog>
  );
}
