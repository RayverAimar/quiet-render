import { useState } from "react";
import { download } from "../../../export/deliver";
import { useT } from "../../../i18n/locale";
import { Notice, SegmentedControl, Slider } from "../../../ui";
import messages from "../messages";
import type { BatchRow } from "../rows/analyze";
import { rowList } from "../rows/describe";
import { JobControls } from "../ui/JobControls";
import { labelsPdf } from "./labels";
import { OutputPanel, type OutputPanelProps } from "./OutputPanel";
import { type Paper, sheetLayout } from "./sheet";
import { useReport } from "./useReport";
import { useUnprintableCaptions } from "./useUnprintableCaptions";

const MIN_CODE_MM = 15;
const MAX_CODE_MM = 80;
const LISTED = 12;

interface LabelsPanelProps extends OutputPanelProps {
  readonly ready: readonly BatchRow[];
  readonly captions: boolean;
}

export function LabelsPanel({
  ready,
  captions,
  skipped,
  current,
  purpose,
  gate,
  stale,
  job,
}: LabelsPanelProps) {
  const t = useT();
  const [report, setReport] = useReport();
  const [paper, setPaper] = useState<Paper>("a4");
  const [codeMm, setCodeMm] = useState(40);
  const layout = sheetLayout({ paper, codeMm, captions });
  const unprintable = useUnprintableCaptions(ready, captions);
  const start = () => {
    if (!layout) return;
    job.run(
      "labels",
      async (signal, progress) => {
        const result = await labelsPdf(
          { labels: ready, layout, codeMm, design: current.design, purpose, logo: current.logo },
          signal,
          progress,
        );
        download(result.pdf, t(messages.keys.labelsFile));
        setReport({
          generated: ready.length - result.skipped.length,
          skipped: skipped + result.skipped.length,
        });
      },
      ready.length,
    );
  };
  return (
    <OutputPanel title={t(messages.keys.labelsTitle)}>
      <SegmentedControl<Paper>
        label={t(messages.keys.paper)}
        size="sm"
        options={[
          { value: "a4", label: t(messages.keys.paperA4) },
          { value: "letter", label: t(messages.keys.paperLetter) },
        ]}
        value={paper}
        onValueChange={setPaper}
      />
      <Slider
        label={t(
          current.design.frame.style === "none"
            ? messages.keys.labelSize
            : messages.keys.labelSizeFramed,
        )}
        min={MIN_CODE_MM}
        max={MAX_CODE_MM}
        step={5}
        value={codeMm}
        onValueChange={setCodeMm}
        format={(mm) => `${mm}\u00a0mm`}
      />
      {layout ? (
        <p className="batch-muted">
          {t(messages.keys.labelsFit, {
            perPage: layout.cells.length,
            pages: Math.max(1, Math.ceil(ready.length / layout.cells.length)),
          })}
        </p>
      ) : (
        <Notice tone="caution">{t(messages.keys.labelsTooBig)}</Notice>
      )}
      {unprintable.length > 0 && (
        <Notice tone="caution">
          {t(
            unprintable.length === 1
              ? messages.keys.unprintableOne
              : messages.keys.unprintableOther,
            {
              rows: rowList(unprintable, LISTED),
            },
          )}
        </Notice>
      )}
      <JobControls
        job={job}
        id="labels"
        icon="download"
        label={t(gate === "confirm" ? messages.keys.labelsAnyway : messages.keys.labelsAction)}
        disabled={stale || ready.length === 0 || !layout || gate === "blocked"}
        onStart={start}
        report={report}
      />
    </OutputPanel>
  );
}
