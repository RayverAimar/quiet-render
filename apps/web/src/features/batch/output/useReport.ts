import { useState } from "react";
import { plural, type Translate } from "../../../i18n/catalog";
import { useT } from "../../../i18n/locale";
import messages from "../messages";

export interface Report {
  readonly generated: number;
  readonly skipped: number;
}

function reportText(t: Translate, report: Report): string {
  const { keys } = messages;
  const generated = plural(t, report.generated, keys.reportGeneratedOne, keys.reportGeneratedOther);
  if (report.skipped === 0) return t(keys.reportOnly, { generated });
  const skipped = plural(t, report.skipped, keys.reportSkippedOne, keys.reportSkippedOther);
  return t(keys.reportPair, { generated, skipped });
}

/** What the last run produced, as the sentence shown under its button. */
export function useReport() {
  const t = useT();
  const [report, setReport] = useState<Report>();
  return [report && reportText(t, report), setReport] as const;
}
