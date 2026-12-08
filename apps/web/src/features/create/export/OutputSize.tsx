import type { CheckReport } from "@quiet-render/check";
import {
  cappedDpi,
  inUnitOf,
  OUTPUT_LIMITS,
  type OutputSettings,
  pixelSize,
  sizeLabel,
} from "../../../design/output";
import type { ScanCheck } from "../../../engine/useScanCheck";
import { formatNumber } from "../../../i18n/define";
import { useT } from "../../../i18n/locale";
import { cx } from "../../../lib/cx";
import { Notice, NumberField, SegmentedControl } from "../../../ui";
import { useSession } from "../editor/session";
import { useEditor } from "../editor/useEditor";
import { exporting } from "../messages/export";
import { style as messages } from "../messages/style";
import { codeSideMm, inUnit, measures, widthForCode } from "./measure";
import type { ExportFormat } from "./produce";
import "./export.css";

/** The report the size answer reads: the last finished one, held while a new check runs. */
function settledReport(check: ScanCheck): CheckReport | undefined {
  if (check.status === "done") return check.report;
  return check.status === "checking" ? check.previous : undefined;
}

/** Whether the code scans at the chosen width, said in the unit the width was typed in. */
function SizeAnswer() {
  const t = useT();
  const { output } = useEditor();
  const { qr, check } = useSession();
  const report = settledReport(check);
  const info = qr.info;
  let line = "";
  let small = false;
  if (info && report?.print.status === "estimated") {
    const minSideMm = report.print.estimate.minSideCm * 10;
    small = codeSideMm(output, info) + 1e-6 < minSideMm;
    const params = {
      size: sizeLabel(t, output),
      min: sizeLabel(t, output, widthForCode(minSideMm, output, info)),
    };
    const key = small
      ? exporting.keys.sizeSmall
      : report.verdict.level === "green"
        ? exporting.keys.sizeGood
        : exporting.keys.sizeEnough;
    line = t(key, params);
  }
  return (
    <p
      className={cx("export-card__safe", small && "export-card__safe--low")}
      data-stale={check.status === "checking" || undefined}
      aria-live="polite"
    >
      {line}
    </p>
  );
}

/** What the file measures: the code, the code with its frame, and the PDF page. */
function MeasureLine({ format }: { readonly format: ExportFormat }) {
  const t = useT();
  const { output, setOutput } = useEditor();
  const { info } = useSession().qr;
  if (!info) return <p className="style-note export-size__measures" />;
  const m = measures(output, info, format);
  const unit = (mm: number) => sizeLabel(t, output, inUnit(mm, output));
  const bare = (mm: number) => formatNumber(t.locale, inUnit(mm, output));
  const cm = (mm: number) => formatNumber(t.locale, Math.round(mm) / 10);
  const parts = [t(exporting.keys.measureCode, { side: unit(m.code) })];
  if (m.framed)
    parts.push(
      t(exporting.keys.measureFramed, {
        width: bare(m.sticker.width),
        height: unit(m.sticker.height),
      }),
    );
  if (output.unit === "px" && format !== "svg") {
    parts.push(t(exporting.keys.measureDpi, { cm: cm(m.sticker.width), dpi: output.dpi }));
  }
  if (output.unit === "cm" && format === "png") parts.push(`${pixelSize(output).width}\u00a0px`);
  if (m.page) {
    parts.push(
      t(exporting.keys.measurePage, { width: cm(m.page.width), height: cm(m.page.height) }),
    );
  }
  return (
    <p className="style-note export-size__measures">
      {parts.join(" · ")}
      {m.page && output.marginMm > 0 && (
        <>
          {" "}
          <button
            type="button"
            className="create-link-button"
            onClick={() => setOutput({ marginMm: 0 }, "output-margin")}
          >
            {t(exporting.keys.noMargin)}
          </button>
        </>
      )}
    </p>
  );
}

/** How big the file is: pixels for screens, centimetres for print, and the margin of a PDF page. */
export function OutputSize({ format }: { readonly format: ExportFormat }) {
  const t = useT();
  const { output, setOutput } = useEditor();
  const capped = cappedDpi(output);
  const pdf = format === "pdf";
  // A vector has no pixel density.
  const dpi = format !== "svg";
  const units: readonly { value: OutputSettings["unit"]; label: string }[] = [
    { value: "px", label: t(messages.keys.unitPx) },
    { value: "cm", label: t(messages.keys.unitCm) },
  ];
  return (
    <div className="export-size">
      <SegmentedControl
        label={t(messages.keys.unit)}
        options={units}
        value={output.unit}
        onValueChange={(unit) => setOutput(inUnitOf(output, unit))}
        block
      />
      <div className="export-size__fields" data-count={1 + Number(dpi) + Number(pdf)}>
        {output.unit === "px" ? (
          <NumberField
            label={t(messages.keys.widthPx)}
            integer
            {...OUTPUT_LIMITS.px}
            value={output.px}
            onValueChange={(px) => setOutput({ px }, "output-px")}
          />
        ) : (
          <NumberField
            label={t(messages.keys.widthCm)}
            {...OUTPUT_LIMITS.cm}
            value={output.cm}
            onValueChange={(cm) => setOutput({ cm }, "output-cm")}
          />
        )}
        {dpi && (
          <NumberField
            label={t(messages.keys.dpi)}
            integer
            {...OUTPUT_LIMITS.dpi}
            value={output.dpi}
            onValueChange={(value) => setOutput({ dpi: value }, "output-dpi")}
          />
        )}
        {pdf && (
          <NumberField
            label={t(messages.keys.pdfMargin)}
            {...OUTPUT_LIMITS.marginMm}
            value={output.marginMm}
            onValueChange={(marginMm) => setOutput({ marginMm }, "output-margin")}
          />
        )}
      </div>
      {dpi && <p className="style-note">{t(messages.keys.dpiHint)}</p>}
      <SizeAnswer />
      <MeasureLine format={format} />
      {output.unit === "cm" && <p className="style-note">{t(messages.keys.outputPrintNote)}</p>}
      {capped !== undefined && format === "png" && (
        <Notice tone="caution">
          {t(messages.keys.outputDpiCapped, {
            cm: output.cm,
            dpi: capped,
            max: OUTPUT_LIMITS.px.max,
          })}
        </Notice>
      )}
    </div>
  );
}
