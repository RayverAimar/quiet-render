import type { FindingCode, Level, Verdict } from "@quiet-render/check";

/** Why the pill shows its level, so the label names the cause instead of a generic failure. */
export type VerdictCause =
  | "clean"
  | "unsure"
  | "risky"
  | "transparent"
  | "unreadable"
  | "contrast"
  | "logo"
  | "rule";

export interface ShownVerdict {
  readonly level: Level;
  readonly cause: VerdictCause;
}

const RED_CAUSES: readonly (readonly [FindingCode, VerdictCause])[] = [
  ["decode_failed", "unreadable"],
  ["decode_mismatch", "unreadable"],
  ["contrast_too_low", "contrast"],
  ["logo_over_budget", "logo"],
];

/**
 * The verdict as shown: risky content and a transparent background never show as green, however
 * well the code scans, and a red that decodes is not called unreadable.
 */
export function shownVerdict(verdict: Verdict, risky: boolean): ShownVerdict {
  const has = (code: FindingCode) => verdict.findings.some((finding) => finding.code === code);
  switch (verdict.level) {
    case "red":
      return { level: "red", cause: RED_CAUSES.find(([code]) => has(code))?.[1] ?? "rule" };
    case "amber":
      return { level: "amber", cause: risky ? "risky" : "unsure" };
    case "green":
      if (risky) return { level: "amber", cause: "risky" };
      // The check judges a transparent code on white; the PNG and SVG files have no white.
      if (has("transparent_background")) return { level: "amber", cause: "transparent" };
      return { level: "green", cause: "clean" };
  }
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
