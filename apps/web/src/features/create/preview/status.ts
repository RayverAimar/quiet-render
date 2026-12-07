import type { ScanCheck } from "../../../engine/useScanCheck";
import type { Translate } from "../../../i18n/catalog";
import type { MessageKey } from "../../../i18n/define";
import { verdicts } from "../../../i18n/messages/check";
import type { PillTone } from "../../../ui";
import messages from "../messages";
import { shownVerdict, type VerdictCause } from "./verdict";

const LEVEL_TONE = {
  green: "positive",
  amber: "caution",
  red: "negative",
} as const satisfies Record<string, PillTone>;

const { keys } = verdicts;

/** A short label for the pill, and the sentence that explains it when it needs one. */
const CAUSE_TEXT: Readonly<Record<VerdictCause, readonly [MessageKey, MessageKey?]>> = {
  clean: [keys.green],
  unsure: [keys.amber, keys.amberDetail],
  risky: [messages.keys.risky, messages.keys.riskyContent],
  transparent: [keys.transparent, keys.transparentDetail],
  unreadable: [keys.red],
  contrast: [keys.redContrast, keys.redContrastDetail],
  logo: [keys.redLogo, keys.redLogoDetail],
  rule: [keys.redRule],
};

export interface ScanStatusView {
  readonly tone: PillTone;
  readonly text: string;
  readonly detail?: string;
}

/** The scan check in one line, or `undefined` while there is nothing to check. */
export function scanStatus(
  t: Translate,
  check: ScanCheck,
  risky: boolean,
): ScanStatusView | undefined {
  switch (check.status) {
    case "idle":
    case "too_long":
      return undefined;
    case "checking":
      return {
        tone: "busy",
        text: check.progress
          ? t(messages.keys.checkProgress, { ...check.progress })
          : t(keys.checking),
      };
    case "failed":
      return { tone: "neutral", text: t(messages.keys.checkFailed) };
    case "done": {
      const { level, cause } = shownVerdict(check.report.verdict, risky);
      const [text, detail] = CAUSE_TEXT[cause];
      return { tone: LEVEL_TONE[level], text: t(text), ...(detail && { detail: t(detail) }) };
    }
  }
}

/** The verdict as one sentence to read out, once the check has settled; `undefined` before. */
export function settledVerdict(t: Translate, check: ScanCheck, risky: boolean): string | undefined {
  if (check.status !== "done" && check.status !== "failed") return undefined;
  const status = scanStatus(t, check, risky);
  return status && [status.text, status.detail].filter(Boolean).join(". ");
}
