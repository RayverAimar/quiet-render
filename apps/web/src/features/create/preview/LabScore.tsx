import type { CheckReport } from "@quiet-render/check";
import { useT } from "../../../i18n/locale";
import { verdicts } from "../../../i18n/messages/check";
import messages from "../messages";

/** "Passed N of M lab tests" and the smallest print size: the claims the check can back. */
export function LabScore({ report }: { readonly report: CheckReport }) {
  const t = useT();
  const { passed, total } = report.verdict;
  const { print } = report;
  if (total === 0 && print.status !== "estimated") return null;
  return (
    <p className="create-status__score" title={t(verdicts.keys.labScoreNote)}>
      {total > 0 && <span>{t(verdicts.keys.labScore, { passed, total })}</span>}
      {print.status === "estimated" && (
        <span>{t(messages.keys.printDown, { side: print.estimate.minSideCm })}</span>
      )}
    </p>
  );
}
