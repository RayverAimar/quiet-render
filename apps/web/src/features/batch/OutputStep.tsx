import type { Purpose } from "@quiet-render/render";
import { useT } from "../../i18n/locale";
import { Notice } from "../../ui";
import type { ExportGate } from "../create/preview/verdict";
import type { CurrentDesign } from "./hooks/useCurrentDesign";
import { useJob } from "./hooks/useJob";
import messages from "./messages";
import { LabelsPanel } from "./output/LabelsPanel";
import type { OutputPanelProps } from "./output/OutputPanel";
import type { ZipFile, ZipFormat } from "./output/protocol";
import { ZipPanel } from "./output/ZipPanel";
import type { BatchRow } from "./rows/analyze";
import { Step } from "./ui/Step";

interface OutputStepProps {
  readonly ready: readonly BatchRow[];
  /** Rows already left out by the preview. */
  readonly skipped: number;
  readonly files: readonly ZipFile[];
  readonly format: ZipFormat;
  readonly onFormatChange: (format: ZipFormat) => void;
  readonly captions: boolean;
  readonly current: CurrentDesign;
  readonly purpose: Purpose;
  readonly gate: ExportGate;
  readonly stale: boolean;
}

export function OutputStep({
  ready,
  files,
  format,
  onFormatChange,
  captions,
  ...shared
}: OutputStepProps) {
  const t = useT();
  const job = useJob<"zip" | "labels">();
  const panel: OutputPanelProps = { ...shared, job };
  return (
    <Step title={t(messages.keys.outputTitle)} area="output">
      {ready.length === 0 && <Notice tone="caution">{t(messages.keys.nothingToGenerate)}</Notice>}
      <ZipPanel {...panel} files={files} format={format} onFormatChange={onFormatChange} />
      <LabelsPanel {...panel} ready={ready} captions={captions} />
    </Step>
  );
}
