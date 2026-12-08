import { encodeOptionsFor, fallbackEcl } from "@quiet-render/render";
import { type ReactNode, useId, useMemo, useState } from "react";
import { purposeOf } from "../../design/output";
import { useT } from "../../i18n/locale";
import { app } from "../../i18n/messages/app";
import { Notice, Page } from "../../ui";
import { looksLikeHeader } from "./csv/header";
import { type Dataset, type Table, toTable } from "./csv/parse";
import { DesignStep } from "./DesignStep";
import { type DesignHandle, useBatchDesign } from "./hooks/useBatchDesign";
import { useBatchRows } from "./hooks/useBatchRows";
import { useCsvRecords } from "./hooks/useCsvRecords";
import { useMapping } from "./hooks/useMapping";
import { useSampleChecks } from "./hooks/useSampleChecks";
import { MappingStep } from "./MappingStep";
import messages from "./messages";
import { route } from "./messages/route";
import { OutputStep } from "./OutputStep";
import type { ZipFile, ZipFormat } from "./output/protocol";
import { PreviewStep, RowsFailed, TemplatePending } from "./PreviewStep";
import { type BatchRow, sampleRows } from "./rows/analyze";
import { fileNames } from "./rows/fileNames";
import { templateReady } from "./rows/template";
import { SourceStep } from "./SourceStep";
import "./batch.css";

function Notes() {
  const t = useT();
  return (
    <div className="batch__notes">
      <Notice tone="info">{t(app.keys.privacy)}</Notice>
    </div>
  );
}

const NEXT = [
  [messages.keys.mapTitle, messages.keys.nextMap],
  [messages.keys.previewTitle, messages.keys.nextPreview],
  [messages.keys.designTitle, messages.keys.nextDesign],
  [messages.keys.outputTitle, messages.keys.nextOutput],
] as const;

/** On desktop, the steps the rows unlock fill the column they will appear in. */
function NextSteps() {
  const t = useT();
  const titleId = useId();
  return (
    <section className="batch-next" aria-labelledby={titleId}>
      <h2 id={titleId} className="batch-next__title">
        {t(messages.keys.nextTitle)}
      </h2>
      <ol className="batch-next__list">
        {NEXT.map(([title, body]) => (
          <li key={title} className="batch-next__item">
            <span className="batch-next__name">{t(title)}</span>
            <span className="batch-muted">{t(body)}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

const NO_ROWS: readonly BatchRow[] = [];

interface WorkspaceProps {
  readonly design: DesignHandle;
  readonly dataset: Dataset;
  readonly table: Table;
  readonly source: ReactNode;
}

function Workspace({ design: { current, apply }, dataset, table, source }: WorkspaceProps) {
  const editor = useMapping(table, dataset);
  const { mapping } = editor;
  const [format, setFormat] = useState<ZipFormat>("png");
  const purpose = purposeOf(current.output);
  const encodeOptions = useMemo(() => {
    const options = encodeOptionsFor(current.design, purpose);
    const ecl = fallbackEcl(current.design);
    return ecl ? { ...options, ecl } : options;
  }, [current, purpose]);
  const analysis = useBatchRows(table, mapping, encodeOptions);
  const waiting =
    mapping.source.mode === "template" && !templateReady(mapping.source.template, table.columns);
  const rows = (!waiting && analysis.rows) || NO_ROWS;
  const ready = useMemo(() => rows.filter((row) => row.problems.length === 0), [rows]);
  const files = useMemo<ZipFile[]>(() => {
    const names = fileNames(
      ready.map((row) => row.name),
      ready.map((row) => row.number),
      format,
    );
    return ready.map((row, n) => ({
      number: row.number,
      payload: row.payload,
      name: names[n] as string,
    }));
  }, [ready, format]);
  const names = useMemo(() => new Map(files.map((file) => [file.number, file.name])), [files]);
  const samples = useMemo(() => sampleRows(rows), [rows]);
  const { checks, gate } = useSampleChecks(samples, current, purpose);

  return (
    <div className="batch batch--split">
      <div className="batch__column batch__column--setup">
        {source}
        <MappingStep table={table} editor={editor} />
        <Notes />
      </div>
      <div className="batch__column" aria-busy={analysis.stale}>
        {waiting ? (
          <TemplatePending />
        ) : analysis.failed ? (
          <RowsFailed onRetry={analysis.retry} />
        ) : (
          analysis.rows && (
            <PreviewStep
              table={table}
              rows={rows}
              names={names}
              current={current}
              purpose={purpose}
            />
          )
        )}
        {(waiting || analysis.rows) && (
          <>
            <DesignStep
              current={current}
              purpose={purpose}
              checks={checks}
              gate={gate}
              onApply={apply}
            />
            <OutputStep
              ready={ready}
              skipped={rows.length - ready.length}
              files={files}
              format={format}
              onFormatChange={setFormat}
              captions={mapping.captionColumn !== null}
              current={current}
              purpose={purpose}
              gate={gate}
              stale={analysis.stale || analysis.failed}
            />
          </>
        )}
      </div>
    </div>
  );
}

export default function BatchPage() {
  const t = useT();
  const csv = useCsvRecords();
  const design = useBatchDesign();
  const { state } = csv;
  const records = state.status === "ready" ? state.records : undefined;
  const [choice, setChoice] = useState<{ records: unknown; hasHeader: boolean }>();
  const hasHeader =
    choice && choice.records === records ? choice.hasHeader : looksLikeHeader(records ?? []);
  const dataset = useMemo(() => records && { records, hasHeader }, [records, hasHeader]);
  const table = useMemo(
    () => dataset && toTable(dataset, (n) => t(messages.keys.columnName, { n })),
    [dataset, t],
  );
  const source = (
    <SourceStep
      csv={csv}
      current={design.current}
      rowCount={table?.rows.length}
      hasHeader={hasHeader}
      onHasHeaderChange={(on) => setChoice({ records, hasHeader: on })}
    />
  );
  return (
    <Page title={t(route.keys.title)} lead={t(messages.keys.lead)}>
      {dataset && table && table.rows.length > 0 ? (
        <Workspace design={design} dataset={dataset} table={table} source={source} />
      ) : (
        <div className="batch batch--split">
          <div className="batch__column">
            {source}
            <Notes />
          </div>
          <NextSteps />
        </div>
      )}
    </Page>
  );
}
