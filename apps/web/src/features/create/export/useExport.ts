import type { CheckReport } from "@quiet-render/check";
import { useCallback, useMemo, useRef, useState } from "react";
import { useT } from "../../../i18n/locale";
import { showToast } from "../../../ui";
import { exporting as messages } from "../messages/export";
import { copyPng, download, shareFile } from "./deliver";
import { type ExportFormat, ExportGateError, type ExportSource, produce } from "./produce";

export type ExportAction = ExportFormat | "copy" | "share";

type ExportState =
  | { readonly status: "idle" }
  | { readonly status: "working"; readonly action: ExportAction; readonly source: ExportSource }
  /** The file failed the scan check; the same action again exports it anyway. */
  | {
      readonly status: "confirm";
      readonly action: ExportAction;
      readonly report: CheckReport;
      readonly source: ExportSource;
    }
  /** The file reads as different content and is not exported. */
  | { readonly status: "blocked"; readonly report: CheckReport; readonly source: ExportSource };

const IDLE: ExportState = { status: "idle" };

function formatOf(action: ExportAction): ExportFormat {
  return action === "copy" || action === "share" ? "png" : action;
}

function gateOf(file: Promise<unknown>): Promise<ExportGateError | undefined> {
  return file.then(
    () => undefined,
    (error: unknown) => (error instanceof ExportGateError ? error : undefined),
  );
}

export interface Exporter {
  readonly state: ExportState;
  run(action: ExportAction): void;
}

export function useExport(source: ExportSource): Exporter {
  const t = useT();
  const [stored, setState] = useState<ExportState>(IDLE);
  // A verdict belongs to one file: any edit asks for a fresh check.
  const state = stored.status === "idle" || stored.source === source ? stored : IDLE;
  const latest = useRef({ source, state });
  latest.current = { source, state };

  const run = useCallback(
    async (action: ExportAction) => {
      const { source: started, state: before } = latest.current;
      const override = before.status === "confirm" && before.action === action;
      const settle = (next: ExportState) =>
        setState((current) =>
          current.status !== "idle" && current.source === started ? next : current,
        );
      setState({ status: "working", action, source: started });
      const file = produce(formatOf(action), started, override);
      try {
        if (action === "copy") {
          await copyPng(file.then(({ blob }) => blob));
          showToast({ message: t(messages.keys.copied) });
        } else {
          const { blob, name } = await file;
          if (action === "share") await shareFile(blob, name);
          else {
            download(blob, name);
            showToast({ message: t(messages.keys.downloaded, { name }) });
          }
        }
      } catch (error) {
        const gate = await gateOf(file);
        if (gate) {
          const { report } = gate;
          settle(
            gate.gate === "confirm"
              ? { status: "confirm", action, report, source: started }
              : { status: "blocked", report, source: started },
          );
          return;
        }
        // Closing the share sheet is a choice, not a failure.
        const aborted = error instanceof DOMException && error.name === "AbortError";
        if (!aborted && latest.current.source === started) {
          showToast({ message: t(messages.keys.failed) });
        }
      }
      settle(IDLE);
    },
    [t],
  );

  return useMemo(() => ({ state, run: (action) => void run(action) }), [state, run]);
}
