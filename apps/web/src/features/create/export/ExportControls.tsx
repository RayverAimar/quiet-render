import { type ReactNode, type RefObject, useMemo } from "react";
import { content as contentMessages } from "../../../content/messages";
import { sizeLabel } from "../../../design/output";
import type { ExportGate } from "../../../design/verdict";
import { canCopyImages, canShareFiles } from "../../../export/deliver";
import { useT } from "../../../i18n/locale";
import { Button, Icon, SegmentedControl, showToast } from "../../../ui";
import { useEditor } from "../editor/useEditor";
import messages from "../messages";
import { exporting } from "../messages/export";
import { OutputSize } from "./OutputSize";
import type { ExportFormat } from "./produce";
import { blockReason, type ExportBlock } from "./reasons";
import type { Exporter } from "./useExport";
import "./export.css";

const FORMATS: readonly ExportFormat[] = ["png", "svg", "pdf"];

export interface ExportChoice {
  readonly exporter: Exporter;
  readonly format: ExportFormat;
  readonly block: ExportBlock | undefined;
  /** The live scan check's say on a download: a failing design is offered "anyway". */
  readonly liveGate: ExportGate;
  readonly onReview: () => void;
}

interface ExportStatusProps extends ExportChoice {
  /** Offers the risk acknowledgement here too, where the form is out of sight (the phone sheet). */
  readonly acknowledge?: (acknowledged: boolean) => void;
}

/** One line beside Download that says why it waits, or what a failed file check found. */
export function ExportStatus({
  exporter,
  block,
  liveGate,
  onReview,
  acknowledge,
}: ExportStatusProps) {
  const t = useT();
  const { state } = exporter;
  const gate =
    state.status === "blocked" || state.status === "confirm"
      ? state.status
      : !block && liveGate === "confirm"
        ? "confirm"
        : undefined;
  let line: ReactNode = null;
  if (gate) {
    line = (
      <>
        <span>
          {t(
            gate === "blocked"
              ? exporting.keys.blockedNote
              : state.status === "confirm"
                ? exporting.keys.confirmNote
                : exporting.keys.mayNotScan,
          )}
        </span>{" "}
        <button type="button" className="create-link-button" onClick={onReview}>
          {t(exporting.keys.review)}
        </button>
      </>
    );
  } else if (block?.code === "acknowledge" && acknowledge) {
    line = (
      <label className="content-acknowledge">
        <input type="checkbox" checked={false} onChange={() => acknowledge(true)} />
        <span>{t(contentMessages.keys.acknowledge)}</span>
      </label>
    );
  } else if (block) {
    line = blockReason(t, block);
  }
  return (
    <div className="export-status" data-tone={gate ? "negative" : "neutral"} aria-live="polite">
      {line && (
        <p className="export-status__line">
          <Icon name={gate ? "alert-triangle" : "info"} size={16} />
          <span>{line}</span>
        </p>
      )}
    </div>
  );
}

export function DownloadButton({
  exporter,
  format,
  block,
  liveGate,
  explainOnTap = false,
  onAcknowledgeFirst,
  wide = false,
  short = false,
  className,
}: ExportChoice & {
  /** "Download" over a small "PNG · 6 cm", where room is tight. */
  readonly short?: boolean;
  /** Says why it is off with a toast on a tap, for touch screens where no tooltip shows. */
  readonly explainOnTap?: boolean;
  /** Takes the person to the risk acknowledgement when a press finds it unticked. */
  readonly onAcknowledgeFirst?: () => void;
  readonly wide?: boolean;
  readonly className?: string;
}) {
  const t = useT();
  const { output } = useEditor();
  const { state, run } = exporter;
  const confirming = state.status === "confirm";
  const what = `${format.toUpperCase()} · ${sizeLabel(t, output)}`;
  const anyway = confirming || liveGate === "confirm";
  const reason = blockReason(t, block);
  const toAcknowledge = block?.code === "acknowledge" ? onAcknowledgeFirst : undefined;
  return (
    <Button
      variant="primary"
      size="lg"
      icon="download"
      block={wide}
      className={className}
      disabled={state.status === "working"}
      disabledReason={reason}
      {...((explainOnTap || toAcknowledge) &&
        reason && {
          onBlockedTap: () => {
            toAcknowledge?.();
            showToast({ message: reason, key: "export" });
          },
        })}
      onClick={() =>
        run(confirming ? state.request : { action: "download", format }, liveGate === "confirm")
      }
    >
      {state.status === "working" ? (
        t(exporting.keys.working)
      ) : anyway ? (
        t(exporting.keys.downloadAnyway)
      ) : short ? (
        <span className="download-label">
          <span>{t(exporting.keys.downloadShort)}</span>{" "}
          <span className="download-label__what">{what}</span>
        </span>
      ) : (
        t(exporting.keys.download, { format: format.toUpperCase(), size: sizeLabel(t, output) })
      )}
    </Button>
  );
}

interface ExportCardProps extends ExportChoice {
  readonly onFormatChange: (format: ExportFormat) => void;
}

/** Format, size and the other ways out of the editor, in one compact card. */
export function ExportCard({ onFormatChange, ...choice }: ExportCardProps) {
  const t = useT();
  const { exporter, format, block } = choice;
  const options = useMemo(
    () =>
      FORMATS.map((value) => ({
        value,
        label: value.toUpperCase(),
      })),
    [],
  );
  const uses = {
    png: exporting.keys.pngUse,
    svg: exporting.keys.svgUse,
    pdf: exporting.keys.pdfUse,
  } as const;
  const reason = blockReason(t, block);
  const copyReason = reason ?? (canCopyImages() ? undefined : t(exporting.keys.copyUnsupported));
  const shareReason = reason ?? (canShareFiles() ? undefined : t(exporting.keys.shareUnsupported));
  return (
    <div className="export-card">
      <div className="export-card__format">
        <SegmentedControl
          label={t(exporting.keys.format)}
          options={options}
          value={format}
          onValueChange={onFormatChange}
          block
        />
        <p className="export-card__use">{t(uses[format])}</p>
      </div>
      <OutputSize format={format} />
      <div className="export-card__actions">
        {format === "png" && (
          <Button
            variant="ghost"
            icon="copy"
            disabledReason={copyReason}
            onClick={() => exporter.run({ action: "copy", format: "png" })}
          >
            {t(exporting.keys.copy)}
          </Button>
        )}
        <Button
          variant="ghost"
          icon="share"
          disabledReason={shareReason}
          onClick={() => exporter.run({ action: "share", format })}
        >
          {t(exporting.keys.share)}
        </Button>
      </div>
      {!reason && <p className="export-card__note">{t(messages.keys.staticNote)}</p>}
    </div>
  );
}

interface SummaryButtonProps {
  readonly open: boolean;
  readonly controls: string;
  readonly onToggle: () => void;
  readonly buttonRef?: RefObject<HTMLButtonElement | null>;
}

export function ExportSummaryButton({ open, controls, onToggle, buttonRef }: SummaryButtonProps) {
  const t = useT();
  return (
    <Button
      ref={buttonRef}
      variant="soft"
      size="lg"
      aria-expanded={open}
      aria-controls={controls}
      onClick={onToggle}
    >
      {t(exporting.keys.options)}
      <Icon name="chevron-up" size={16} className="export-summary__chevron" />
    </Button>
  );
}
