import type { FindingCode, Level, StressCategory, Verdict } from "@quiet-render/check";
import type { CautionCode } from "@quiet-render/payloads";

/** Why the pill shows its level, so the label names the cause instead of a generic failure. */
export type VerdictCause =
  | "clean"
  | "unsure"
  | "risky"
  | "caution"
  | "transparent"
  | "unreadable"
  | "contrast"
  | "faint"
  | "small"
  | "logo"
  | "rule";

export interface ShownVerdict {
  readonly level: Level;
  readonly cause: VerdictCause;
}

function redCause(has: (code: FindingCode) => boolean): VerdictCause {
  if (has("decode_mismatch")) return "unreadable";
  // Low contrast is the reason a decode fails, so it is named instead of a bare "unreadable".
  if (has("contrast_too_low")) return has("decode_failed") ? "faint" : "contrast";
  if (has("decode_failed")) return "unreadable";
  return has("logo_over_budget") ? "logo" : "rule";
}

/** What the content itself calls for, apart from how the code scans. */
export interface ContentConcern {
  /** A danger-level warning. */
  readonly risky: boolean;
  /** A caution-level warning, when there is one. */
  readonly caution: CautionCode | undefined;
}

/** For a check of the design alone, where the content speaks for itself elsewhere. */
export const NO_CONCERN: ContentConcern = { risky: false, caution: undefined };

/**
 * The verdict as shown: risky or cautioned content and a transparent background never show as
 * green, however well the code scans, and a red that decodes is not called unreadable.
 */
export function shownVerdict(verdict: Verdict, { risky, caution }: ContentConcern): ShownVerdict {
  const has = (code: FindingCode) => verdict.findings.some((finding) => finding.code === code);
  switch (verdict.level) {
    case "red":
      return { level: "red", cause: redCause(has) };
    case "amber":
      if (risky) return { level: "amber", cause: "risky" };
      return { level: "amber", cause: has("print_module_small") ? "small" : "unsure" };
    case "green":
      if (risky) return { level: "amber", cause: "risky" };
      if (caution) return { level: "amber", cause: "caution" };
      // The check judges a transparent code on white; the PNG and SVG files have no white.
      if (has("transparent_background")) return { level: "amber", cause: "transparent" };
      return { level: "green", cause: "clean" };
  }
}

export type AmberReason =
  | "logo"
  | "contrast"
  | "quietZone"
  | "modules"
  | "inverted"
  | StressCategory
  | "print";

const STATIC_REASONS: readonly (readonly [FindingCode, AmberReason])[] = [
  ["logo_near_budget", "logo"],
  ["contrast_borderline", "contrast"],
  ["inverted_polarity", "inverted"],
  ["quiet_zone_small", "quietZone"],
  ["module_scale_small", "modules"],
];

/** The main reason an amber verdict may fail: a rule it brushes, else the stress that failed most. */
export function amberReason(verdict: Verdict): AmberReason | undefined {
  for (const [code, reason] of STATIC_REASONS) {
    if (verdict.findings.some((finding) => finding.code === code)) return reason;
  }
  const failed = new Map<StressCategory, number>();
  for (const finding of verdict.findings) {
    if (finding.code !== "lab_case_failed") continue;
    const { category } = finding.params;
    failed.set(category, (failed.get(category) ?? 0) + 1);
  }
  const [worst] = [...failed].sort((a, b) => b[1] - a[1]);
  if (worst) return worst[0];
  return verdict.findings.some((finding) => finding.code === "print_size_unknown")
    ? "print"
    : undefined;
}

export type ExportGate = "open" | "confirm" | "blocked";

/**
 * Whether a file with this verdict may be exported: a red one needs a second, explicit tap, and one
 * that reads as different content is never offered.
 */
export function exportGate(verdict: Verdict): ExportGate {
  if (verdict.findings.some((finding) => finding.code === "decode_mismatch")) return "blocked";
  return verdict.level === "red" ? "confirm" : "open";
}
