import type { CheckReport, Finding, Severity } from "@quiet-render/check";
import { useRef } from "react";
import type { ScanCheck } from "../../../engine/useScanCheck";
import { formatList } from "../../../i18n/define";
import { describeFinding, describeFix } from "../../../i18n/describe";
import { useT } from "../../../i18n/locale";
import { app } from "../../../i18n/messages/app";
import { labCases, verdicts } from "../../../i18n/messages/check";
import { DESKTOP, useMediaQuery } from "../../../lib/useMediaQuery";
import {
  Announcement,
  Button,
  Dialog,
  Notice,
  NoticeList,
  type NoticeTone,
  Pill,
  Sheet,
} from "../../../ui";
import { applyFix } from "../editor/fixes";
import { sharperOutput } from "../editor/output";
import { useSession } from "../editor/session";
import { useEditor } from "../editor/useEditor";
import messages from "../messages";
import { scanStatus, settledVerdict } from "./status";

const SEVERITY_TONE: Readonly<Record<Severity, NoticeTone>> = {
  error: "danger",
  warning: "caution",
  info: "info",
};

function findingKey(finding: Finding): string {
  return "case" in finding.params ? `${finding.code}:${finding.params.case}` : finding.code;
}

interface OneTapFix {
  readonly key: string;
  readonly label: string;
  readonly run: () => void;
}

function useFixes(report: CheckReport): readonly OneTapFix[] {
  const t = useT();
  const { apply, output } = useEditor();
  const { qr } = useSession();
  const { fixes, level } = report.verdict;
  const list: OneTapFix[] = [];
  // The check cannot see the export size, so the fix for a file too coarse to decode lives here.
  const sharper = level !== "green" && qr.info && sharperOutput(output, qr.info.widthModules);
  if (sharper) {
    list.push({
      key: "sharper",
      label:
        sharper.unit === "px"
          ? t(messages.keys.fixSharperPx, { px: sharper.px })
          : t(messages.keys.fixSharperDpi, { dpi: sharper.dpi }),
      run: () => apply((state) => ({ ...state, output: sharper })),
    });
  }
  for (const fix of fixes) {
    list.push({
      key: fix.code,
      label: describeFix(t, fix),
      run: () => apply((state) => applyFix(state, fix, qr.info)),
    });
  }
  return list;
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
      <h3 className="create-findings__title">{t(messages.keys.fixesTitle)}</h3>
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
  const { passed, total, findings } = report.verdict;
  const { print } = report;
  if (total === 0) return null;
  const missed = findings.flatMap((finding) =>
    finding.code === "lab_case_failed" ? [t(labCases.keys[finding.params.case])] : [],
  );
  return (
    <details className="create-findings__lab">
      <summary>{t(verdicts.keys.labScore, { passed, total })}</summary>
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
  const { risky } = useSession();
  const causes = report.verdict.findings.filter((finding) => finding.code !== "lab_case_failed");
  const clean = report.verdict.findings.length === 0;
  return (
    <>
      {clean && !risky && <Notice tone="info">{t(messages.keys.findingsNone)}</Notice>}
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
  const { risky } = session;
  const check: ScanCheck = fileReport ? { status: "done", report: fileReport } : session.check;
  const Overlay = useMediaQuery(DESKTOP) ? Dialog : Sheet;
  const status = scanStatus(t, check, risky);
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
        <Announcement message={settledVerdict(t, check, risky)} />
      </div>
    </Overlay>
  );
}
