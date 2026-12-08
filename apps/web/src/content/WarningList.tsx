import { cautionRank, type Warning } from "@quiet-render/payloads";
import { describeWarning } from "../i18n/describe";
import { useT } from "../i18n/locale";
import { NoticeSummary, type SummaryItem } from "../ui";
import { content as messages } from "./messages";

interface WarningListProps {
  readonly warnings: readonly Warning[];
}

export function WarningList({ warnings }: WarningListProps) {
  const t = useT();
  const ranked = [...warnings].sort((a, b) => cautionRank(a.code) - cautionRank(b.code));
  const items: SummaryItem[] = ranked.map((warning) => ({
    id: warning.code,
    severity: warning.severity,
    text: describeWarning(t, warning),
  }));
  return <NoticeSummary items={items} moreLabel={t(messages.keys.why)} />;
}
