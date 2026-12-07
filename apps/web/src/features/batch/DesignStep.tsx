import type { Purpose } from "@quiet-render/render";
import { hrefFor } from "../../app/router";
import type { Translate } from "../../i18n/catalog";
import { useT } from "../../i18n/locale";
import { verdicts } from "../../i18n/messages/check";
import { Announcement, Icon, Notice, Pill } from "../../ui";
import { scanStatus, settledVerdict } from "../create/preview/status";
import type { ExportGate } from "../create/preview/verdict";
import type { CurrentDesign } from "./hooks/useCurrentDesign";
import type { SampleCheck } from "./hooks/useSampleChecks";
import messages from "./messages";
import type { Sample } from "./rows/analyze";
import { QrThumb } from "./ui/QrThumb";
import { Step } from "./ui/Step";

interface DesignStepProps {
  readonly current: CurrentDesign;
  readonly purpose: Purpose;
  readonly checks: readonly SampleCheck[];
  readonly gate: ExportGate;
}

const ROLE = {
  first: messages.keys.sampleFirst,
  last: messages.keys.sampleLast,
  longest: messages.keys.sampleLongest,
} as const;

function roleLabel(t: Translate, sample: Sample): string {
  return t(ROLE[sample.role], { row: sample.row.number });
}

function SampleResult({
  sample,
  check,
  current,
  purpose,
}: SampleCheck & Omit<DesignStepProps, "checks" | "gate">) {
  const t = useT();
  const status = scanStatus(t, check, false);
  const label = roleLabel(t, sample);
  const verdict = settledVerdict(t, check, false);
  return (
    <li className="batch-sample">
      <QrThumb
        payload={sample.row.payload}
        design={current.design}
        purpose={purpose}
        logo={current.logo}
        alt={label}
        size="md"
      />
      <div className="batch-sample__text">
        <p className="batch-sample__role">{label}</p>
        <p className="batch-sample__payload num">{sample.row.payload}</p>
        <div className="batch-sample__status" aria-busy={check.status === "checking"}>
          {status && <Pill tone={status.tone}>{status.text}</Pill>}
          {check.status === "done" && check.report.verdict.total > 0 && (
            <span className="batch-muted">
              {t(verdicts.keys.labScore, {
                passed: check.report.verdict.passed,
                total: check.report.verdict.total,
              })}
            </span>
          )}
          <Announcement message={verdict && `${label}: ${verdict}`} />
        </div>
      </div>
    </li>
  );
}

export function DesignStep({ current, purpose, checks, gate }: DesignStepProps) {
  const t = useT();
  return (
    <Step
      title={t(messages.keys.designTitle)}
      area="design"
      aside={
        <a className="batch-link" href={hrefFor("/")}>
          <Icon name="sliders" size={16} />
          {t(messages.keys.editDesign)}
        </a>
      }
    >
      <p className="batch-muted">{t(messages.keys.designNote)}</p>
      {checks.length > 0 && (
        <>
          <p className="batch-muted">{t(messages.keys.sampleNote)}</p>
          <ul className="batch-samples">
            {checks.map(({ sample, check }) => (
              <SampleResult
                key={sample.role}
                sample={sample}
                check={check}
                current={current}
                purpose={purpose}
              />
            ))}
          </ul>
        </>
      )}
      {gate === "confirm" && <Notice tone="caution">{t(messages.keys.sampleRed)}</Notice>}
      {gate === "blocked" && <Notice tone="danger">{t(messages.keys.sampleBlocked)}</Notice>}
    </Step>
  );
}
