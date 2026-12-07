import { useId, useRef, useState } from "react";
import { useT } from "../../i18n/locale";
import { useFileDrop } from "../../lib/useFileDrop";
import { Button, Icon, Notice, Switch, TextArea } from "../../ui";
import type { CsvRecords } from "./hooks/useCsvRecords";
import messages from "./messages";
import { Step } from "./ui/Step";

interface SourceStepProps {
  readonly csv: CsvRecords;
  /** Data rows once loaded. */
  readonly rowCount: number | undefined;
  readonly hasHeader: boolean;
  readonly onHasHeaderChange: (on: boolean) => void;
}

function DropZone({ onFile }: { readonly onFile: (file: File) => void }) {
  const t = useT();
  const input = useRef<HTMLInputElement>(null);
  const hintId = useId();
  const drop = useFileDrop(([file]) => file, onFile);
  return (
    <fieldset className="batch-drop" data-over={drop.over || undefined} {...drop.targetProps}>
      <Icon name="upload" size={24} className="batch-drop__icon" />
      <legend className="batch-drop__title">{t(messages.keys.dropTitle)}</legend>
      <p id={hintId} className="batch-drop__hint">
        {t(messages.keys.dropHint)}
      </p>
      <Button
        variant="primary"
        icon="upload"
        onClick={() => input.current?.click()}
        aria-describedby={hintId}
      >
        {t(messages.keys.chooseFile)}
      </Button>
      <input
        ref={input}
        type="file"
        accept=".csv,.tsv,.txt,text/csv,text/plain"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) onFile(file);
          event.target.value = "";
        }}
      />
    </fieldset>
  );
}

function PasteRows({ onRows }: { readonly onRows: (text: string) => void }) {
  const t = useT();
  const [text, setText] = useState("");
  return (
    <div className="batch-paste">
      <TextArea
        label={t(messages.keys.pasteLabel)}
        placeholder={t(messages.keys.pastePlaceholder)}
        value={text}
        onValueChange={setText}
        rows={4}
        spellCheck={false}
        className="batch-paste__field"
      />
      <Button disabled={text.trim() === ""} onClick={() => onRows(text)}>
        {t(messages.keys.pasteAction)}
      </Button>
    </div>
  );
}

export function SourceStep({ csv, rowCount, hasHeader, onHasHeaderChange }: SourceStepProps) {
  const t = useT();
  const { state } = csv;
  return (
    <Step title={t(messages.keys.sourceTitle)} area="source">
      {state.status === "ready" ? (
        <>
          <div className="batch-loaded">
            <Icon name="check-circle" size={20} className="batch-loaded__icon" />
            <p className="batch-loaded__text">
              {state.source
                ? t(messages.keys.loaded, { rows: rowCount ?? 0, source: state.source })
                : t(messages.keys.loadedPasted, { rows: rowCount ?? 0 })}
            </p>
            <Button size="sm" variant="ghost" icon="refresh" onClick={csv.clear}>
              {t(messages.keys.replace)}
            </Button>
          </div>
          <Switch
            label={t(messages.keys.hasHeader)}
            checked={hasHeader}
            onCheckedChange={onHasHeaderChange}
          />
        </>
      ) : (
        <>
          <DropZone onFile={(file) => csv.load(file, file.name)} />
          <PasteRows onRows={(text) => csv.load(text, "")} />
          {state.status === "reading" && <p className="batch-muted">{t(messages.keys.reading)}</p>}
          {state.status === "failed" && (
            <Notice tone="danger">{t(messages.keys.readFailed)}</Notice>
          )}
        </>
      )}
    </Step>
  );
}
