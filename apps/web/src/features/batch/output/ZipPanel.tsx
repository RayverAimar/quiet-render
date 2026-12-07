import { useT } from "../../../i18n/locale";
import { SegmentedControl } from "../../../ui";
import { cappedDpi, pixelSize, widthMm } from "../../create/editor/output";
import { download } from "../../create/export/deliver";
import messages from "../messages";
import { JobControls } from "../ui/JobControls";
import { zipper } from "../workers";
import { OutputPanel, type OutputPanelProps } from "./OutputPanel";
import type { ZipFile, ZipFormat } from "./protocol";
import { useReport } from "./useReport";

interface ZipPanelProps extends OutputPanelProps {
  readonly files: readonly ZipFile[];
  readonly format: ZipFormat;
  readonly onFormatChange: (format: ZipFormat) => void;
}

export function ZipPanel({
  files,
  format,
  onFormatChange,
  skipped,
  current,
  purpose,
  gate,
  stale,
  job,
}: ZipPanelProps) {
  const t = useT();
  const [report, setReport] = useReport();
  const { width, dpi } = pixelSize(current.output);
  const capped = cappedDpi(current.output);
  const start = () =>
    job.run(
      "zip",
      async (signal, progress) => {
        const result = await zipper.call(
          {
            files,
            design: current.design,
            purpose,
            ...(current.logo && { logo: current.logo }),
            format,
            widthPx: width,
            dpi,
            widthMm: widthMm(current.output),
          },
          { signal, onProgress: ({ completed, total }) => progress(completed, total) },
        );
        download(new Blob([result.zip], { type: "application/zip" }), t(messages.keys.zipFile));
        setReport({
          generated: files.length - result.skipped.length,
          skipped: skipped + result.skipped.length,
        });
      },
      files.length,
    );
  return (
    <OutputPanel title={t(messages.keys.zipTitle)}>
      <SegmentedControl<ZipFormat>
        label={t(messages.keys.format)}
        size="sm"
        options={[
          { value: "png", label: "PNG" },
          { value: "svg", label: "SVG" },
        ]}
        value={format}
        onValueChange={onFormatChange}
      />
      {format === "png" && (
        <p className="batch-muted">
          {capped === undefined
            ? t(messages.keys.sizeNote, { px: width, dpi: Math.round(dpi) })
            : t(messages.keys.sizeNoteCapped, {
                px: width,
                dpi: capped,
                requested: current.output.dpi,
              })}
        </p>
      )}
      <JobControls
        job={job}
        id="zip"
        variant="primary"
        icon="download"
        label={t(gate === "confirm" ? messages.keys.zipAnyway : messages.keys.zipAction)}
        disabled={stale || files.length === 0 || gate === "blocked"}
        onStart={start}
        report={report}
      />
    </OutputPanel>
  );
}
