import type { CheckReport, Finding, Severity } from "@quiet-render/check";
import { useRef } from "react";
import designMessages from "../../../design/messages";
import { scanStatus } from "../../../design/status";
import type { ScanCheck } from "../../../engine/useScanCheck";
import { formatList } from "../../../i18n/define";
import { describeFinding } from "../../../i18n/describe";
import { useT } from "../../../i18n/locale";
import { app } from "../../../i18n/messages/app";
import { labCases, verdicts } from "../../../i18n/messages/check";
import { DESKTOP, useMediaQuery } from "../../../lib/useMediaQuery";
import { Button, Dialog, Notice, NoticeList, type NoticeTone, Pill, Sheet } from "../../../ui";
import { useSession } from "../editor/session";
import messages from "../messages";
import { SpecSheet } from "./SpecSheet";
import { useFixes } from "./useFixes";
import "./preview.css";

const SEVERITY_TONE: Readonly<Record<Severity, NoticeTone>> = {
  error: "danger",
  warning: "caution",
  info: "info",
};

function findingKey(finding: Finding): string {
  return "case" in finding.params ? `${finding.code}:${finding.params.case}` : finding.code;
}

interface ReportProps {
  readonly report: CheckReport;
  /** Runs after a fix, whose button then goes away, so focus has somewhere to land. */
  readonly onFixed: () => void;
}

function Fixes({ report, onFixed }: ReportProps) {
  const t = useT();
  const fixes = useFixes(report);
  if (fixes.length === 0) return null;
  return (
    <section className="create-findings__fixes">
      <h3 className="create-findings__title">{t(designMessages.keys.fixesTitle)}</h3>
      {fixes.map((fix, index) => (
        <Button
          key={fix.key}
          variant={index === 0 ? "primary" : "secondary"}
          icon="wand"
          block
          onClick={() => {
            fix.run();
            onFixed();
          }}
        >
          {fix.label}
        </Button>
      ))}
    </section>
  );
}

function LabDetails({ report }: { readonly report: CheckReport }) {
  const t = useT();
  const { passed, total, findings, level } = report.verdict;
  const { print } = report;
  if (total === 0) return null;
  const missed = findings.flatMap((finding) =>
    finding.code === "lab_case_failed" ? [t(labCases.keys[finding.params.case])] : [],
  );
  return (
    <details className="create-findings__lab">
      {/* A full score beside an amber or red verdict reads as a contradiction, so it waits inside. */}
      <summary>
        {level === "green"
          ? t(verdicts.keys.labScore, { passed, total })
          : t(messages.keys.labDetails)}
      </summary>
      {level !== "green" && <p>{t(verdicts.keys.labScore, { passed, total })}</p>}
      {missed.length > 0 && (
        <p>{t(messages.keys.labMissed, { cases: formatList(t.locale, missed) })}</p>
      )}
      {print.status === "estimated" && (
        <p>{t(messages.keys.printDown, { side: print.estimate.minSideCm })}</p>
      )}
      <p className="create-findings__method">{t(verdicts.keys.labScoreNote)}</p>
    </details>
  );
}

function Report({ report, onFixed }: ReportProps) {
  const t = useT();
  const { risky, caution } = useSession();
  const causes = report.verdict.findings.filter((finding) => finding.code !== "lab_case_failed");
  const clean = report.verdict.findings.length === 0;
  return (
    <>
      {clean && !risky && !caution && <Notice tone="info">{t(messages.keys.findingsNone)}</Notice>}
      {causes.length > 0 && (
        <NoticeList>
          {causes.map((finding) => (
            <li key={findingKey(finding)}>
              <Notice tone={SEVERITY_TONE[finding.severity]}>{describeFinding(t, finding)}</Notice>
            </li>
          ))}
        </NoticeList>
      )}
      <Fixes report={report} onFixed={onFixed} />
      <LabDetails report={report} />
    </>
  );
}

interface FindingsDialogProps {
  readonly open: boolean;
  readonly onClose: () => void;
  /** The check of an exported file, which can differ from the preview's; the preview's otherwise. */
  readonly fileReport?: CheckReport | undefined;
}

/** What the scan check found, in plain words, each problem with the tap that fixes it. */
export function FindingsDialog({ open, onClose, fileReport }: FindingsDialogProps) {
  const t = useT();
  const session = useSession();
  const check: ScanCheck = fileReport ? { status: "done", report: fileReport } : session.check;
  const Overlay = useMediaQuery(DESKTOP) ? Dialog : Sheet;
  const status = scanStatus(t, check, session);
  const verdict = useRef<HTMLDivElement>(null);
  return (
    <Overlay
      open={open}
      onClose={onClose}
      title={t(messages.keys.findingsTitle)}
      closeLabel={t(app.keys.close)}
    >
      <div className="create-findings">
        <div ref={verdict} className="create-findings__verdict" tabIndex={-1}>
          {status && <Pill tone={status.tone}>{status.text}</Pill>}
          {(status?.detail || fileReport) && (
            <p>
              {[status?.detail, fileReport && t(messages.keys.fileReport)]
                .filter(Boolean)
                .join(" ")}
            </p>
          )}
        </div>
        {check.status === "done" && (
          <Report report={check.report} onFixed={() => verdict.current?.focus()} />
        )}
        {session.qr.info && <SpecSheet info={session.qr.info} />}
      </div>
    </Overlay>
  );
}
