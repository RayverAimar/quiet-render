import { useMemo, useState } from "react";
import { firstCaution, hasDanger } from "../../content/build";
import { fileTitle } from "../../content/spec";
import { pixelSize, purposeOf } from "../../design/output";
import { prefetchQr } from "../../engine/prefetch";
import { useQr } from "../../engine/useQr";
import { useScanCheck } from "../../engine/useScanCheck";
import { useT } from "../../i18n/locale";
import { useContent } from "./content/useContent";
import type { Session } from "./editor/session";
import { useEditorState } from "./editor/useEditor";
import { useUndoShortcuts } from "./editor/useUndoShortcuts";
import { codeSideMm } from "./export/measure";
import { useExport } from "./export/useExport";
import messages from "./messages";
import { matchPeek, type PeekControls, usePeekTarget } from "./preview/peek";
import { SAMPLE_PAYLOAD } from "./preview/sample";
import { useArrival } from "./preview/useArrival";

const ALT_NAME_LENGTH = 80;

const clip = (text: string): string =>
  text.length > ALT_NAME_LENGTH ? `${text.slice(0, ALT_NAME_LENGTH).trimEnd()}…` : text;

/** Everything Create renders from: the content, the design, their render, check and export. */
export function useCreateSession() {
  const t = useT();
  const contentEditor = useContent();
  const editor = useEditorState();
  useUndoShortcuts(editor);
  const { spec, draft, content } = contentEditor;
  const { design, output, logo } = editor;
  const { payload } = content;
  const [arrival, dismissArrival] = useArrival(editor, contentEditor);

  const purpose = purposeOf(output);
  const qr = useQr(payload, design, { purpose, logo });
  const printSideMm = qr.info ? codeSideMm(output, qr.info) : undefined;
  const check = useScanCheck(payload, design, {
    purpose,
    printSideMm,
    width: pixelSize(output).width,
    logo,
    enabled: qr.status !== "too_long",
  });

  const [peekTarget, showPeek] = usePeekTarget();
  const peekText = payload || SAMPLE_PAYLOAD;
  const peek = matchPeek(
    peekTarget,
    useQr(peekTarget ? peekText : "", peekTarget ?? design, { purpose, logo }),
    { design, ready: qr.status === "ready" || (payload === "" && qr.status === "empty") },
  );
  const peekControls = useMemo<PeekControls>(
    () => ({
      show: showPeek,
      warm(designs) {
        const controller = new AbortController();
        const sources = designs.map((option) => ({
          text: peekText,
          design: option,
          purpose,
          ...(logo && { logo }),
        }));
        void prefetchQr(sources, controller.signal);
        return () => controller.abort();
      },
    }),
    [showPeek, peekText, purpose, logo],
  );

  const risky = hasDanger(content);
  const caution = firstCaution(content);
  const [acknowledgedFor, setAcknowledgedFor] = useState<string>();
  const acknowledged = payload !== "" && acknowledgedFor === payload;
  const acknowledge = (on: boolean) => setAcknowledgedFor(on ? payload : undefined);

  const name = spec.name(draft).trim();
  const type = t(spec.label);
  const alt = name
    ? t(messages.keys.previewAlt, { type, name: clip(name) })
    : t(messages.keys.previewAltType, { type });
  const session = useMemo<Session>(
    () => ({ payload, qr, check, risky, caution, alt }),
    [payload, qr, check, risky, caution, alt],
  );
  const title = fileTitle(spec, draft);
  const shareable = useMemo(
    () => (payload ? { type: spec.type, draft } : undefined),
    [payload, spec.type, draft],
  );
  const exporter = useExport(
    useMemo(
      () => ({ text: payload, title, design, output, logo }),
      [payload, title, design, output, logo],
    ),
  );

  return {
    contentEditor,
    editor,
    arrival,
    dismissArrival,
    peek,
    peekControls,
    acknowledged,
    acknowledge,
    session,
    shareable,
    exporter,
  };
}
