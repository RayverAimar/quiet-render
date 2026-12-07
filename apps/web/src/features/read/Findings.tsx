import type { Severity, Warning } from "@quiet-render/payloads";
import type { Translate } from "../../i18n/catalog";
import { describeWarning } from "../../i18n/describe";
import { useT } from "../../i18n/locale";
import { Notice, NoticeList, type NoticeTone } from "../../ui";
import type { HiddenFinding, Link } from "./analyze";
import { HIDDEN_LABELS, LINK_LABELS } from "./labels";
import messages from "./messages";

const { keys } = messages;

const TONE: Readonly<Record<Severity, NoticeTone>> = {
  info: "info",
  warn: "caution",
  danger: "danger",
};

const RANK: Readonly<Record<Severity, number>> = { danger: 0, warn: 1, info: 2 };

function describeLinkFinding(t: Translate, finding: Warning): string {
  const key = LINK_LABELS[finding.code];
  return key ? t(key, finding.params) : describeWarning(t, finding);
}

interface FindingsProps {
  readonly hidden: readonly HiddenFinding[];
  readonly link: Link | undefined;
  readonly embedded?: readonly Link[];
}

/** Everything worth a second look, the most serious first. */
export function Findings({ hidden, link, embedded = [] }: FindingsProps) {
  const t = useT();
  const items = [
    ...hidden.map((finding) => ({
      id: finding.kind,
      severity: finding.severity,
      text: t(HIDDEN_LABELS[finding.kind], { codePoint: finding.codePoint }),
    })),
    ...(link?.findings ?? []).map((finding) => ({
      id: finding.code,
      severity: finding.severity,
      text: describeLinkFinding(t, finding),
    })),
    ...embedded.flatMap(({ host, findings }) =>
      findings.map((finding) => ({
        id: `${host} ${finding.code}`,
        severity: finding.severity,
        text: t(keys.embeddedFinding, { host, finding: describeLinkFinding(t, finding) }),
      })),
    ),
  ].sort((a, b) => RANK[a.severity] - RANK[b.severity]);
  if (items.length === 0) return null;
  return (
    <NoticeList>
      {items.map((item) => (
        <li key={item.id}>
          <Notice tone={TONE[item.severity]}>{item.text}</Notice>
        </li>
      ))}
    </NoticeList>
  );
}
