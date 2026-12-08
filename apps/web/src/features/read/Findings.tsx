import { cautionRank, type Warning } from "@quiet-render/payloads";
import { content } from "../../content/messages";
import type { Translate } from "../../i18n/catalog";
import { describeWarning } from "../../i18n/describe";
import { useT } from "../../i18n/locale";
import { NoticeSummary, type SummaryItem } from "../../ui";
import type { HiddenFinding, Link } from "./analyze";
import { HIDDEN_LABELS, LINK_LABELS } from "./labels";
import messages from "./messages";

const { keys } = messages;

function describeLinkFinding(t: Translate, finding: Warning): string {
  const key = LINK_LABELS[finding.code];
  return key ? t(key, finding.params) : describeWarning(t, finding);
}

interface FindingsProps {
  readonly hidden: readonly HiddenFinding[];
  readonly link: Link | undefined;
  readonly embedded?: readonly Link[];
  readonly opens?: readonly Warning[];
}

/** The most serious finding as the headline; the rest behind "Why?". */
export function Findings({ hidden, link, embedded = [], opens = [] }: FindingsProps) {
  const t = useT();
  const items: (SummaryItem & { readonly code: string })[] = [
    ...opens.map((finding) => ({
      code: finding.code,
      id: finding.code,
      severity: finding.severity,
      text: describeLinkFinding(t, finding),
    })),
    ...hidden.map((finding) => ({
      code: finding.code,
      id: finding.kind,
      severity: finding.severity,
      text: t(HIDDEN_LABELS[finding.kind], { codePoint: finding.codePoint }),
    })),
    ...(link?.findings ?? []).map((finding) => ({
      code: finding.code,
      id: finding.code,
      severity: finding.severity,
      text: describeLinkFinding(t, finding),
    })),
    ...embedded.flatMap(({ displayHost, findings }) =>
      findings.map((finding) => ({
        code: finding.code,
        id: `${displayHost} ${finding.code}`,
        severity: finding.severity,
        text: t(keys.embeddedFinding, {
          host: displayHost,
          finding: describeLinkFinding(t, finding),
        }),
      })),
    ),
  ];
  const ranked = items.sort((a, b) => cautionRank(a.code) - cautionRank(b.code));
  return <NoticeSummary items={ranked} moreLabel={t(content.keys.why)} />;
}
