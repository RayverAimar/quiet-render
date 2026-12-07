import { useMemo, useState } from "react";
import { useQr } from "../../engine/useQr";
import { useScanCheck } from "../../engine/useScanCheck";
import { useT } from "../../i18n/locale";
import { app } from "../../i18n/messages/app";
import { useInView } from "../../lib/useInView";
import { DESKTOP, useMediaQuery } from "../../lib/useMediaQuery";
import { Button, Notice, Page, Switch } from "../../ui";
import { ShowToScan } from "../display/ShowToScan";
import { hasDanger, isBlank } from "./content/build";
import { ContentForm } from "./content/ContentForm";
import { ContentNotices } from "./content/ContentNotices";
import { fileTitle } from "./content/spec";
import { TypeChips } from "./content/TypeChips";
import { useContent } from "./content/useContent";
import { pixelSize, purposeOf, widthMm } from "./editor/output";
import { type Session, SessionContext } from "./editor/session";
import { EditorContext, useEditorState } from "./editor/useEditor";
import { useUndoShortcuts } from "./editor/useUndoShortcuts";
import { ExportBar } from "./export/ExportBar";
import { useExport } from "./export/useExport";
import messages from "./messages";
import { content as contentMessages } from "./messages/content";
import { route } from "./messages/route";
import { ArrivalNotice } from "./preview/ArrivalNotice";
import { EditorActions } from "./preview/EditorActions";
import { FindingsDialog } from "./preview/FindingsDialog";
import { Glance } from "./preview/Glance";
import { Preview } from "./preview/Preview";
import { ScanStatus, ScanSummary } from "./preview/ScanStatus";
import { SpecSheet } from "./preview/SpecSheet";
import { UndoRedo } from "./preview/UndoRedo";
import { useArrival } from "./preview/useArrival";
import { StylePanel } from "./style/StylePanel";
import type { StyleTab } from "./style/StyleTabs";
import "./create.css";

const ALT_NAME_LENGTH = 80;

const clip = (text: string): string =>
  text.length > ALT_NAME_LENGTH ? `${text.slice(0, ALT_NAME_LENGTH).trimEnd()}…` : text;

export default function CreatePage() {
  const t = useT();
  const desktop = useMediaQuery(DESKTOP);
  const contentEditor = useContent();
  const editor = useEditorState();
  useUndoShortcuts(editor);
  const { spec, draft, content } = contentEditor;
  const { design, output, logo } = editor;
  const { payload } = content;
  const [arrival, dismissArrival] = useArrival(editor, contentEditor);

  const purpose = purposeOf(output);
  const qr = useQr(payload, design, { purpose, logo });
  const printSideMm =
    purpose === "print" && qr.info
      ? (widthMm(output) * qr.info.symbolModules) / qr.info.widthModules
      : undefined;
  const check = useScanCheck(payload, design, {
    purpose,
    printSideMm,
    width: pixelSize(output).width,
    logo,
    enabled: qr.status !== "too_long",
  });

  const risky = hasDanger(content);
  const [acknowledgedFor, setAcknowledgedFor] = useState<string>();
  const acknowledged = payload !== "" && acknowledgedFor === payload;

  const name = spec.name(draft).trim();
  const type = t(spec.label);
  const alt = name
    ? t(messages.keys.previewAlt, { type, name: clip(name) })
    : t(messages.keys.previewAltType, { type });
  const session = useMemo<Session>(
    () => ({ payload, qr, check, risky, alt }),
    [payload, qr, check, risky, alt],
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

  const [sheetOpen, setSheetOpen] = useState(false);
  const [tab, setTab] = useState<StyleTab>("templates");
  const [findingsOpen, setFindingsOpen] = useState(false);
  const openFindings = () => setFindingsOpen(true);
  const { state: exportState } = exporter;
  const fileReport =
    exportState.status === "confirm" || exportState.status === "blocked"
      ? exportState.report
      : undefined;
  const [previewRef, previewInView] = useInView<HTMLDivElement>();
  const glance = !desktop && !previewInView && qr.svg !== undefined;
  // On desktop the notes sit under the content, so they come before the result in focus order.
  const notes = (
    <div className="create__notes">
      <Notice tone="info">{t(app.keys.privacy)}</Notice>
      <Notice tone="info">{t(messages.keys.staticNote)}</Notice>
      <Switch
        label={t(contentMessages.keys.remember)}
        hint={t(contentMessages.keys.rememberHint)}
        checked={contentEditor.remembered}
        onCheckedChange={contentEditor.setRemembered}
      />
    </div>
  );

  return (
    <Page title={t(route.keys.title)} lead={t(app.keys.tagline)}>
      <EditorContext value={editor}>
        <SessionContext value={session}>
          <div className="create">
            <section className="create__content">
              <TypeChips value={spec.type} onValueChange={contentEditor.selectType} />
              <ContentForm editor={contentEditor} />
              <ContentNotices
                spec={spec}
                content={content}
                acknowledged={acknowledged}
                onAcknowledge={(on) => setAcknowledgedFor(on ? payload : undefined)}
              />
            </section>

            {desktop && notes}

            <section className="create__result" aria-label={t(messages.keys.previewTitle)}>
              {arrival && <ArrivalNotice arrival={arrival} onDismiss={dismissArrival} />}
              <div ref={previewRef}>
                <Preview content={content} sample={arrival !== undefined && isBlank(spec, draft)} />
              </div>
              <div className="create__verdict">
                <ScanStatus onOpen={openFindings} />
                <div className="create__tools">
                  <UndoRedo />
                  <ShowToScan svg={qr.svg} alt={alt} />
                  <EditorActions content={shareable} />
                </div>
              </div>
              {qr.svg !== undefined && <ScanSummary />}
              <FindingsDialog
                open={findingsOpen}
                onClose={() => setFindingsOpen(false)}
                fileReport={fileReport}
              />
              <div className="create__dock" data-viewport-edge="bottom">
                {glance && <Glance content={content} onOpen={openFindings} />}
                <ExportBar
                  onReview={openFindings}
                  exporter={exporter}
                  ready={qr.status === "ready" || qr.status === "rendering"}
                  needsAcknowledgement={risky && !acknowledged}
                  leading={(compact) =>
                    !desktop && (
                      <Button
                        icon="sliders"
                        className="export-bar__customize"
                        aria-label={t(messages.keys.customize)}
                        onClick={() => setSheetOpen(true)}
                      >
                        {!compact && (
                          <span className="export-bar__customize-label">
                            {t(messages.keys.customize)}
                          </span>
                        )}
                      </Button>
                    )
                  }
                />
              </div>
              {qr.info && <SpecSheet info={qr.info} />}
            </section>

            <StylePanel
              open={sheetOpen}
              onClose={() => setSheetOpen(false)}
              tab={tab}
              onTabChange={setTab}
              glance={
                <Glance content={content}>
                  <UndoRedo />
                </Glance>
              }
            />

            {!desktop && notes}
          </div>
        </SessionContext>
      </EditorContext>
    </Page>
  );
}
