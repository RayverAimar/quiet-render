import type { Warning } from "@quiet-render/payloads";
import { describeWarning } from "../../../i18n/describe";
import { useT } from "../../../i18n/locale";
import { Notice, NoticeList, type NoticeTone } from "../../../ui";

const TONE: Readonly<Record<Warning["severity"], NoticeTone>> = {
  info: "info",
  warn: "caution",
  danger: "danger",
};

export function WarningList({ warnings }: { readonly warnings: readonly Warning[] }) {
  const t = useT();
  if (warnings.length === 0) return null;
  return (
    <NoticeList>
      {warnings.map((warning) => (
        <li key={warning.code}>
          <Notice tone={TONE[warning.severity]}>{describeWarning(t, warning)}</Notice>
        </li>
      ))}
    </NoticeList>
  );
}
