import { type ReactNode, useMemo } from "react";
import { useT } from "../../../i18n/locale";
import { Button, Menu, type MenuItem, Notice } from "../../../ui";
import { exporting as messages } from "../messages/export";
import { canCopyImages, canShareFiles } from "./deliver";
import type { ExportAction, Exporter } from "./useExport";

type Secondary = Exclude<ExportAction, "png">;

interface ExportBarProps {
  readonly exporter: Exporter;
  /** There is a code to export. */
  readonly ready: boolean;
  /** The content carries a risk the person has not acknowledged yet. */
  readonly needsAcknowledgement: boolean;
  /** A control that shares the row with the download button; `compact` while the row is crowded. */
  readonly leading?: (compact: boolean) => ReactNode;
  /** Opens the file's own check, with its findings and fixes. */
  readonly onReview: () => void;
}

export function ExportBar({
  exporter,
  ready,
  needsAcknowledgement,
  leading,
  onReview,
}: ExportBarProps) {
  const t = useT();
  const { state, run } = exporter;
  const items = useMemo(() => {
    const list: MenuItem<Secondary>[] = [
      { id: "svg", label: t(messages.keys.svg), icon: "download" },
      { id: "pdf", label: t(messages.keys.pdf), icon: "download" },
    ];
    if (canCopyImages()) list.push({ id: "copy", label: t(messages.keys.copy), icon: "copy" });
    if (canShareFiles()) list.push({ id: "share", label: t(messages.keys.share), icon: "share" });
    return list;
  }, [t]);

  const working = state.status === "working";
  const disabled = !ready || needsAcknowledgement || working;
  const confirming = state.status === "confirm";
  return (
    <div className="export-bar">
      {(state.status === "blocked" || confirming) && (
        <div className="export-bar__gate">
          <Notice tone="danger">
            {t(confirming ? messages.keys.confirmNote : messages.keys.blockedNote)}
          </Notice>
          <Button size="sm" icon="alert-triangle" onClick={onReview}>
            {t(messages.keys.review)}
          </Button>
        </div>
      )}
      {ready && needsAcknowledgement && (
        <Notice tone="caution">{t(messages.keys.acknowledgeFirst)}</Notice>
      )}
      <div className="export-bar__actions">
        {leading?.(confirming)}
        <Button
          variant="primary"
          icon="download"
          block
          disabled={disabled}
          onClick={() => run(confirming ? state.action : "png")}
        >
          {working
            ? t(messages.keys.working)
            : confirming
              ? t(messages.keys.downloadAnyway)
              : t(messages.keys.downloadPng)}
        </Button>
        <Menu
          label={t(messages.keys.moreFormats)}
          variant="primary"
          side="top"
          items={items}
          onSelect={run}
          disabled={disabled}
        />
      </div>
    </div>
  );
}
