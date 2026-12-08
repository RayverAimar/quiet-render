import { type ReactNode, useId, useRef, useState } from "react";
import { hrefFor } from "../../app/router";
import { content as contentMessages } from "../../content/messages";
import { settledVerdict } from "../../design/status";
import { exportGate } from "../../design/verdict";
import type { ScanCheck } from "../../engine/useScanCheck";
import { useT } from "../../i18n/locale";
import { app } from "../../i18n/messages/app";
import { DESKTOP, useMediaQuery } from "../../lib/useMediaQuery";
import { Page, PageAnnouncement, Popover, Sheet, Switch } from "../../ui";
import { ShowToScan } from "../display/ShowToScan";
import { CreateDock } from "./CreateDock";
import { ContentForm } from "./content/ContentForm";
import { ContentNotices } from "./content/ContentNotices";
import { TypePicker } from "./content/TypePicker";
import { SessionContext } from "./editor/session";
import { EditorContext } from "./editor/useEditor";
import {
  DownloadButton,
  ExportCard,
  type ExportChoice,
  ExportStatus,
  ExportSummaryButton,
} from "./export/ExportControls";
import type { ExportFormat } from "./export/produce";
import { exportBlock } from "./export/reasons";
import messages from "./messages";
import { exporting } from "./messages/export";
import { route } from "./messages/route";
import { style as styleMessages } from "./messages/style";
import { ArrivalNotice } from "./preview/ArrivalNotice";
import { FindingsDialog } from "./preview/FindingsDialog";
import { KeepActions } from "./preview/KeepActions";
import { Preview } from "./preview/Preview";
import { PeekContext } from "./preview/peek";
import { UndoRedo } from "./preview/UndoRedo";
import { VerdictLine } from "./preview/VerdictLine";
import { CaptionReview } from "./style/CaptionReview";
import type { StylePart } from "./style/parts";
import { StyleSection } from "./style/StyleSection";
import { StyleSheet } from "./style/StyleSheet";
import { useCreateSession } from "./useCreateSession";
import "./create.css";

export default function CreatePage() {
  const t = useT();
  const desktop = useMediaQuery(DESKTOP);
  const {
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
  } = useCreateSession();
  const { spec, content } = contentEditor;
  const { qr, check, risky, alt } = session;

  const [format, setFormat] = useState<ExportFormat>("png");
  const [panel, setPanel] = useState<StylePart>();
  const [sheetPart, setSheetPart] = useState<StylePart>();
  const [exportOpen, setExportOpen] = useState(false);
  const [findingsOpen, setFindingsOpen] = useState(false);
  const exportCardId = useId();
  const acknowledgeId = useId();
  const focusAcknowledge = () => {
    const box = document.getElementById(acknowledgeId);
    box?.focus({ preventScroll: true });
    box?.scrollIntoView({ block: "center" });
  };
  const summaryButton = useRef<HTMLButtonElement>(null);
  const stageActions = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLElement>(null);
  const openFindings = () => setFindingsOpen(true);
  const { state: exportState } = exporter;
  const fileReport =
    exportState.status === "confirm" || exportState.status === "blocked"
      ? exportState.report
      : undefined;
  // One voice for the verdict: the file's while its findings are open, else the live one.
  const announced: ScanCheck =
    findingsOpen && fileReport ? { status: "done", report: fileReport } : check;
  const liveGate = check.status === "done" ? exportGate(check.report.verdict) : "open";
  const choice: ExportChoice = {
    exporter,
    format,
    block: exportBlock({
      content,
      qr: qr.status,
      needsAcknowledgement: risky && !acknowledged,
      blocked: liveGate === "blocked",
    }),
    liveGate,
    onReview: openFindings,
  };

  const preview = <Preview content={content} peek={peek} />;
  const verdict = (
    <VerdictLine
      content={content}
      peeking={peek !== undefined}
      onFindings={openFindings}
      onSize={() => setExportOpen(true)}
    />
  );
  const card = <ExportCard {...choice} onFormatChange={setFormat} />;
  const remember = (
    <Switch
      label={t(contentMessages.keys.remember)}
      hint={t(
        contentEditor.remembered
          ? contentMessages.keys.rememberHintOn
          : contentMessages.keys.rememberHint,
      )}
      checked={contentEditor.remembered}
      onCheckedChange={contentEditor.setRemembered}
    />
  );
  const peekStage: ReactNode = (
    <div className="create-stage create-stage--peek">
      {preview}
      {verdict}
    </div>
  );

  return (
    <Page title={t(route.keys.title)}>
      <EditorContext value={editor}>
        <SessionContext value={session}>
          <PeekContext value={peekControls}>
            <div className="create">
              <div className="create__side">
                <TypePicker value={spec.type} onValueChange={contentEditor.selectType} />
                <CaptionReview type={spec.type} />
                <ContentForm editor={contentEditor} />
                <ContentNotices
                  spec={spec}
                  content={content}
                  acknowledged={acknowledged}
                  onAcknowledge={acknowledge}
                  acknowledgeId={acknowledgeId}
                />
                <div className="create-remember">{remember}</div>
                {desktop && <StyleSection open={panel} onOpenChange={setPanel} />}
                <KeepActions content={shareable} />
                <p className="create__promise">
                  {t(app.keys.promise)} <a href={hrefFor("/about")}>{t(app.keys.promiseCheck)}</a>
                </p>
              </div>

              <section
                ref={stage}
                className="create-stage"
                aria-label={t(messages.keys.previewTitle)}
              >
                <div className="create-stage__bar">
                  {qr.svg && !choice.block && <ShowToScan svg={qr.svg} alt={alt} />}
                  {!desktop && <UndoRedo className="create-stage__undo" />}
                </div>
                {arrival && <ArrivalNotice arrival={arrival} onDismiss={dismissArrival} />}
                {preview}
                {verdict}
                {desktop && (
                  <div className="create-stage__export">
                    <ExportStatus {...choice} />
                    <div ref={stageActions} className="create-stage__actions" data-toast-avoid>
                      <DownloadButton {...choice} onAcknowledgeFirst={focusAcknowledge} />
                      <div className="export-anchor">
                        <ExportSummaryButton
                          open={exportOpen}
                          controls={exportCardId}
                          buttonRef={summaryButton}
                          onToggle={() => setExportOpen((open) => !open)}
                        />
                        <Popover
                          open={exportOpen}
                          onClose={() => setExportOpen(false)}
                          id={exportCardId}
                          label={t(exporting.keys.options)}
                          anchor={summaryButton}
                          within={stageActions}
                          className="export-popover"
                        >
                          {card}
                        </Popover>
                      </div>
                    </div>
                  </div>
                )}
              </section>

              {!desktop && (
                <>
                  <CreateDock
                    choice={choice}
                    stage={stage}
                    onStyle={() => setSheetPart("look")}
                    onOptions={() => setExportOpen(true)}
                    onAcknowledgeFirst={focusAcknowledge}
                  />
                  <StyleSheet part={sheetPart} onPartChange={setSheetPart} peek={peekStage} />
                  <Sheet
                    open={exportOpen}
                    onClose={() => setExportOpen(false)}
                    title={t(exporting.keys.options)}
                    closeLabel={t(styleMessages.keys.done)}
                    closeAsText
                    peek={peekStage}
                    actions={
                      <div className="export-sheet__actions">
                        <ExportStatus {...choice} acknowledge={acknowledge} />
                        <DownloadButton {...choice} wide />
                      </div>
                    }
                  >
                    {card}
                  </Sheet>
                </>
              )}

              <FindingsDialog
                open={findingsOpen}
                onClose={() => setFindingsOpen(false)}
                fileReport={fileReport}
              />
              <PageAnnouncement message={settledVerdict(t, announced, session)} />
            </div>
          </PeekContext>
        </SessionContext>
      </EditorContext>
    </Page>
  );
}
