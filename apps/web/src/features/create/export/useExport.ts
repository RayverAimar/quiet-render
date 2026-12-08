import type { CheckReport } from "@quiet-render/check";
import { useCallback, useMemo, useRef, useState } from "react";
import { copyPng, download, shareFile } from "../../../export/deliver";
import { useT } from "../../../i18n/locale";
import { showToast } from "../../../ui";
import { exporting as messages } from "../messages/export";
import { type ExportFormat, ExportGateError, type ExportSource, produce } from "./produce";

type ExportAction = "download" | "copy" | "share";

interface ExportRequest {
  readonly action: ExportAction;
  readonly format: ExportFormat;
}

type ExportState =
  | { readonly status: "idle" }
  | { readonly status: "working"; readonly request: ExportRequest; readonly source: ExportSource }
  /** The file failed the scan check; the same request again exports it anyway. */
  | {
      readonly status: "confirm";
      readonly request: ExportRequest;
      readonly report: CheckReport;
      readonly source: ExportSource;
    }
  /** The file reads as different content and is not exported. */
  | { readonly status: "blocked"; readonly report: CheckReport; readonly source: ExportSource };

const IDLE: ExportState = { status: "idle" };

const sameRequest = (a: ExportRequest, b: ExportRequest): boolean =>
  a.action === b.action && a.format === b.format;

function gateOf(file: Promise<unknown>): Promise<ExportGateError | undefined> {
  return file.then(
    () => undefined,
    (error: unknown) => (error instanceof ExportGateError ? error : undefined),
  );
}

export interface Exporter {
  readonly state: ExportState;
  /** `override` exports a file that fails the scan check, for a person already warned of it. */
  run(request: ExportRequest, override?: boolean): void;
}

export function useExport(source: ExportSource): Exporter {
  const t = useT();
  const [stored, setState] = useState<ExportState>(IDLE);
  // A verdict belongs to one file: any edit asks for a fresh check.
  const state = stored.status === "idle" || stored.source === source ? stored : IDLE;
  const latest = useRef({ source, state });
  latest.current = { source, state };

  const run = useCallback(
    async (request: ExportRequest, warned: boolean) => {
      const { source: started, state: before } = latest.current;
      const override =
        warned || (before.status === "confirm" && sameRequest(before.request, request));
      const settle = (next: ExportState) =>
        setState((current) =>
          current.status !== "idle" && current.source === started ? next : current,
        );
      setState({ status: "working", request, source: started });
      // The clipboard takes images only as PNG.
      const format = request.action === "copy" ? "png" : request.format;
      const file = produce(format, started, override);
      try {
        if (request.action === "copy") {
          await copyPng(file.then(({ blob }) => blob));
          showToast({ message: t(messages.keys.copied), key: "export" });
        } else {
          const { blob, name } = await file;
          if (request.action === "share") {
            await shareFile(blob, name);
            showToast({ message: t(messages.keys.shared), key: "export" });
          } else {
            download(blob, name);
            showToast({ message: t(messages.keys.downloaded, { name }), key: "export" });
          }
        }
      } catch (error) {
        const gate = await gateOf(file);
        if (gate) {
          const { report } = gate;
          settle(
            gate.gate === "confirm"
              ? { status: "confirm", request, report, source: started }
              : { status: "blocked", report, source: started },
          );
          return;
        }
        // Closing the share sheet is a choice, not a failure.
        const aborted = error instanceof DOMException && error.name === "AbortError";
        if (!aborted && latest.current.source === started) {
          showToast({ message: t(messages.keys.failed), key: "export" });
        }
      }
      settle(IDLE);
    },
    [t],
  );

  return useMemo(
    () => ({ state, run: (request, override = false) => void run(request, override) }),
    [state, run],
  );
}
