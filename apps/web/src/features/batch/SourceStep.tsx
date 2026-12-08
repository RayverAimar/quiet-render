import { useId, useRef, useState } from "react";
import { hrefFor } from "../../app/router";
import { purposeOf } from "../../design/output";
import { plural } from "../../i18n/catalog";
import { useT } from "../../i18n/locale";
import { cx } from "../../lib/cx";
import { useFileDrop } from "../../lib/useFileDrop";
import { Button, Icon, Notice, Switch, TextArea } from "../../ui";
import type { BatchDesign } from "./hooks/useBatchDesign";
import type { CsvRecords } from "./hooks/useCsvRecords";
import messages from "./messages";
import { QrThumb } from "./ui/QrThumb";
import { Step } from "./ui/Step";

interface SourceStepProps {
  readonly csv: CsvRecords;
  readonly current: BatchDesign;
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
  const [asked, setAsked] = useState(false);
  const empty = text.trim() === "";
  return (
    <div className="batch-paste">
      <TextArea
        label={t(messages.keys.pasteLabel)}
        placeholder={t(messages.keys.pastePlaceholder)}
        value={text}
        onValueChange={(next) => {
          setText(next);
          setAsked(false);
        }}
        error={asked && empty ? t(messages.keys.pasteEmpty) : undefined}
        rows={4}
        spellCheck={false}
        className="batch-paste__field"
      />
      <Button onClick={() => (empty ? setAsked(true) : onRows(text))}>
        {t(messages.keys.pasteAction)}
      </Button>
    </div>
  );
}

const PREVIEW_PAYLOAD = "https://example.com";

/** Says up front which design the codes will wear, with a way to change it. */
function DesignNote({ current }: { readonly current: BatchDesign }) {
  const t = useT();
  return (
    <div className="batch-design-note">
      <QrThumb
        payload={PREVIEW_PAYLOAD}
        design={current.design}
        purpose={purposeOf(current.output)}
        logo={current.logo}
        alt={t(messages.keys.designAlt)}
      />
      <p className="batch-design-note__text">{t(messages.keys.sourceDesign)}</p>
      <a className="batch-link" href={hrefFor("/")}>
        <Icon name="sliders" size={16} />
        {t(messages.keys.editDesign)}
      </a>
    </div>
  );
}

export function SourceStep({
  csv,
  current,
  rowCount,
  hasHeader,
  onHasHeaderChange,
}: SourceStepProps) {
  const t = useT();
  const { state } = csv;
  const rows = rowCount ?? 0;
  return (
    <Step title={t(messages.keys.sourceTitle)} area="source">
      {state.status === "ready" ? (
        <>
          <div className="batch-loaded">
            <Icon
              name={rows > 0 ? "check-circle" : "alert-triangle"}
              size={20}
              className={cx("batch-loaded__icon", rows === 0 && "batch-loaded__icon--caution")}
            />
            <p className="batch-loaded__text">
              {state.source
                ? plural(t, rows, messages.keys.loadedOne, messages.keys.loadedOther, {
                    source: state.source,
                  })
                : plural(t, rows, messages.keys.loadedPastedOne, messages.keys.loadedPastedOther)}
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
          {rows === 0 && <Notice tone="caution">{t(messages.keys.headerOnly)}</Notice>}
        </>
      ) : (
        <>
          <DropZone onFile={(file) => csv.load(file, file.name)} />
          <PasteRows onRows={(text) => csv.load(text, "")} />
          {state.status === "reading" && <p className="batch-muted">{t(messages.keys.reading)}</p>}
          {state.status === "failed" && (
            <Notice tone="danger">{t(messages.keys.readFailed)}</Notice>
          )}
          {state.status === "no_rows" && <Notice tone="caution">{t(messages.keys.noRows)}</Notice>}
        </>
      )}
      <DesignNote current={current} />
    </Step>
  );
}
