import type { CheckReport } from "@quiet-render/check";
import type { ScanCheck } from "../engine/useScanCheck";
import type { Translate } from "../i18n/catalog";
import type { MessageKey } from "../i18n/define";
import { verdicts } from "../i18n/messages/check";
import { cautions } from "../i18n/messages/payloads";
import type { PillTone } from "../ui";
import messages from "./messages";
import {
  type AmberReason,
  amberReason,
  type ContentConcern,
  shownVerdict,
  type VerdictCause,
} from "./verdict";

const LEVEL_TONE = {
  green: "positive",
  amber: "caution",
  red: "negative",
} as const satisfies Record<string, PillTone>;

const { keys } = verdicts;

/** A short label for the pill, and the sentence that explains it when it needs one. */
const CAUSE_TEXT: Readonly<
  Record<Exclude<VerdictCause, "caution">, readonly [MessageKey, MessageKey?]>
> = {
  clean: [keys.green],
  unsure: [keys.amber, keys.amberDetail],
  risky: [messages.keys.risky, messages.keys.riskyContent],
  transparent: [keys.transparent, keys.transparentDetail],
  unreadable: [keys.red],
  contrast: [keys.redContrast, keys.redContrastDetail],
  faint: [keys.redContrast, keys.redFaintDetail],
  small: [keys.small],
  logo: [keys.redLogo, keys.redLogoDetail],
  rule: [keys.redRule],
};

const AMBER_TEXT: Readonly<Record<AmberReason, MessageKey>> = {
  logo: keys.amberLogo,
  contrast: keys.amberContrast,
  quietZone: keys.amberQuietZone,
  modules: keys.amberModules,
  inverted: keys.amberInverted,
  lighting: keys.amberLighting,
  resolution: keys.amberResolution,
  optics: keys.amberOptics,
  geometry: keys.amberGeometry,
  compression: keys.amberCompression,
  print: keys.amberPrint,
};

export interface ScanStatusView {
  readonly tone: PillTone;
  readonly text: string;
  readonly detail?: string;
  /** The last verdict, held while a new test runs. */
  readonly stale?: boolean;
}

function causeText(
  cause: VerdictCause,
  { caution }: ContentConcern,
  report: CheckReport,
): readonly [MessageKey, MessageKey?] {
  if (cause === "unsure") {
    const reason = amberReason(report.verdict);
    return [keys.amber, reason ? AMBER_TEXT[reason] : keys.amberDetail];
  }
  if (cause !== "caution") return CAUSE_TEXT[cause];
  return [caution ? cautions.keys[caution] : keys.amber, messages.keys.cautionContent];
}

function reportStatus(t: Translate, report: CheckReport, concern: ContentConcern): ScanStatusView {
  const { level, cause } = shownVerdict(report.verdict, concern);
  const [text, detail] = causeText(cause, concern, report);
  return { tone: LEVEL_TONE[level], text: t(text), ...(detail && { detail: t(detail) }) };
}

/** The scan check in one line, or `undefined` while there is nothing to check. */
export function scanStatus(
  t: Translate,
  check: ScanCheck,
  concern: ContentConcern,
): ScanStatusView | undefined {
  switch (check.status) {
    case "idle":
    case "too_long":
      return undefined;
    case "checking":
      return check.previous
        ? { ...reportStatus(t, check.previous, concern), stale: true }
        : { tone: "busy", text: t(keys.checking) };
    case "failed":
      return { tone: "neutral", text: t(messages.keys.checkFailed) };
    case "done":
      return reportStatus(t, check.report, concern);
  }
}

/** The verdict as one sentence to read out, once the check has settled; `undefined` before. */
export function settledVerdict(
  t: Translate,
  check: ScanCheck,
  concern: ContentConcern,
): string | undefined {
  if (check.status !== "done" && check.status !== "failed") return undefined;
  const status = scanStatus(t, check, concern);
  return status && [status.text, status.detail].filter(Boolean).join(". ");
}
