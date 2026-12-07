import type { Purpose } from "@quiet-render/render";
import { useState } from "react";
import { plural, type Translate } from "../../i18n/catalog";
import { describeWarning } from "../../i18n/describe";
import { useT } from "../../i18n/locale";
import { DESKTOP, useMediaQuery } from "../../lib/useMediaQuery";
import { Button, MiddleTruncate, Notice } from "../../ui";
import { download } from "../create/export/deliver";
import { type Table, toCsv } from "./csv/parse";
import type { CurrentDesign } from "./hooks/useCurrentDesign";
import messages from "./messages";
import type { BatchRow } from "./rows/analyze";
import { describeProblem, rowList } from "./rows/describe";
import { QrThumb } from "./ui/QrThumb";
import { Step } from "./ui/Step";

const SHOWN = 10;
const MORE_PROBLEMS = 10;
const LISTED = 12;
/** Ready rows a phone shows before "show all": they look alike, the skipped ones matter. */
const PHONE_READY = 4;

interface PreviewStepProps {
  readonly table: Table;
  readonly rows: readonly BatchRow[];
  /** File names of the rows that will be generated, by row number. */
  readonly names: ReadonlyMap<number, string>;
  readonly current: CurrentDesign;
  readonly purpose: Purpose;
}

function RowStatus({ row }: { readonly row: BatchRow }) {
  const t = useT();
  const notices =
    row.problems.length > 0
      ? row.problems.map(
          (problem) => ({ tone: "danger", text: describeProblem(t, problem) }) as const,
        )
      : row.notes.map((note) => ({ tone: "caution", text: describeWarning(t, note) }) as const);
  return (
    <>
      {row.problems.length === 0 && <span className="batch-ok">{t(messages.keys.rowOk)}</span>}
      {notices.length > 0 && (
        <ul className="batch-problems">
          {notices.map(({ tone, text }) => (
            <li key={text}>
              <Notice tone={tone}>{text}</Notice>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

const flagged = (row: BatchRow): boolean => row.problems.length > 0 || row.notes.length > 0;

function summary(t: Translate, ready: number, skipped: number, noted: number): string {
  const { keys } = messages;
  const parts =
    skipped > 0
      ? [
          plural(t, ready, keys.generatedOne, keys.generatedOther),
          plural(t, skipped, keys.skippedOne, keys.skippedOther),
        ]
      : [plural(t, ready, keys.readyOne, keys.readyOther)];
  if (noted > 0) parts.push(plural(t, noted, keys.notedOne, keys.notedOther));
  return parts.join(" · ");
}

/** Stands in for the preview while the template names no column yet. */
export function TemplatePending() {
  const t = useT();
  return (
    <Step title={t(messages.keys.previewTitle)} area="preview">
      <Notice tone="info">{t(messages.keys.templatePending)}</Notice>
    </Step>
  );
}

/** Stands in for the preview when checking the rows failed. */
export function RowsFailed({ onRetry }: { readonly onRetry: () => void }) {
  const t = useT();
  return (
    <Step title={t(messages.keys.previewTitle)} area="preview">
      <Notice tone="danger">{t(messages.keys.rowsFailed)}</Notice>
      <Button icon="refresh" onClick={onRetry}>
        {t(messages.keys.retry)}
      </Button>
    </Step>
  );
}

export function PreviewStep({ table, rows, names, current, purpose }: PreviewStepProps) {
  const t = useT();
  const { keys } = messages;
  const desktop = useMediaQuery(DESKTOP);
  const [expanded, setExpanded] = useState(false);
  const skipped = rows.filter((row) => row.problems.length > 0);
  const ready = rows.length - skipped.length;
  const noted = rows.filter((row) => row.problems.length === 0 && row.notes.length > 0).length;
  const later = rows.filter((row) => row.number > SHOWN && flagged(row)).slice(0, MORE_PROBLEMS);
  const listed = [...rows.slice(0, SHOWN), ...later];
  const compact = listed.filter((row, n) => n < PHONE_READY || flagged(row));
  const collapsible = !desktop && compact.length < listed.length;
  const shown = collapsible && !expanded ? compact : listed;

  const downloadSkipped = () => {
    const reasons = skipped.map((row) => [
      ...(table.rows[row.number - 1] ?? []),
      row.problems.map((problem) => describeProblem(t, problem)).join(" "),
    ]);
    const csv = toCsv([[...table.columns, t(messages.keys.skippedReason)], ...reasons]);
    download(new Blob([`﻿${csv}`], { type: "text/csv" }), t(messages.keys.skippedFile));
  };

  return (
    <Step
      title={t(messages.keys.previewTitle)}
      area="preview"
      aside={
        <p className="batch-muted batch-step__aside">
          {t(later.length > 0 ? messages.keys.firstRowsAndFlagged : messages.keys.firstRows, {
            shown: Math.min(SHOWN, rows.length),
            total: rows.length,
          })}
        </p>
      }
    >
      <p className="batch-summary" role="status">
        {summary(t, ready, skipped.length, noted)}
      </p>
      <div className="batch-table__scroll">
        <table className="batch-table">
          <thead>
            <tr>
              <th scope="col">{t(messages.keys.columnRow)}</th>
              <th scope="col">{t(messages.keys.columnCode)}</th>
              <th scope="col">{t(messages.keys.columnContent)}</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((row) => (
              <tr key={row.number} data-skipped={row.problems.length > 0 || undefined}>
                <td className="batch-table__number num">{row.number}</td>
                <td className="batch-table__code">
                  {row.problems.length === 0 && (
                    <QrThumb
                      payload={row.payload}
                      design={current.design}
                      purpose={purpose}
                      logo={current.logo}
                      alt={t(messages.keys.thumbAlt, { row: row.number })}
                    />
                  )}
                </td>
                <td className="batch-table__content">
                  <div className="batch-table__cell">
                    <MiddleTruncate
                      className="batch-table__payload num"
                      text={row.payload || "—"}
                    />
                    {names.has(row.number) && (
                      <span className="batch-table__file">
                        {t(messages.keys.columnFile)}: {names.get(row.number)}
                      </span>
                    )}
                    <RowStatus row={row} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {collapsible && (
        <Button
          size="sm"
          variant="ghost"
          icon={expanded ? "chevron-up" : "chevron-down"}
          className="batch-table__toggle"
          onClick={() => setExpanded((open) => !open)}
        >
          {expanded ? t(keys.showFewer) : t(keys.showAll, { count: listed.length })}
        </Button>
      )}
      {skipped.length > 0 && (
        <div className="batch-skipped">
          <p className="batch-muted">
            {t(skipped.length === 1 ? keys.skippedListOne : keys.skippedListOther, {
              rows: rowList(
                skipped.map((row) => row.number),
                LISTED,
              ),
            })}
          </p>
          <Button size="sm" icon="download" onClick={downloadSkipped}>
            {t(messages.keys.downloadSkipped)}
          </Button>
        </div>
      )}
    </Step>
  );
}
