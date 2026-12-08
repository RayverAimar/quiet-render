import type { Finding, FindingCode, Fix } from "./codes";
import type { AdvisoryResult, Match } from "./decoder/types";
import type { LabCaseId, StressCategory } from "./lab";
import type { PrintResult } from "./print";
import { floor2 } from "./round";
import { checkStatic, type DesignFacts, type StaticMetrics, THRESHOLDS } from "./static";

export type Level = "green" | "amber" | "red";

export interface Verdict {
  readonly level: Level;
  readonly passed: number;
  readonly total: number;
  readonly findings: readonly Finding[];
  readonly fixes: readonly Fix[];
}

export interface LabResult {
  readonly id: LabCaseId;
  readonly category: StressCategory;
  readonly match: Match;
}

export interface DecodeOutcome {
  readonly clean: Match;
  readonly lab: readonly LabResult[];
  /** Cases in the suite, including any not run because the clean decode failed. */
  readonly labTotal: number;
  readonly print: PrintResult;
  readonly advisory?: AdvisoryResult;
}

/** Contrast a design should reach before lighting failures stop pointing at colour. */
const STRONG_CONTRAST = 7;
const SCALE_FOR_RESOLUTION = 0.9;

function decodeFindings(outcome: DecodeOutcome): Finding[] {
  const findings: Finding[] = [];
  if (outcome.clean === "none")
    findings.push({ code: "decode_failed", severity: "error", params: {} });
  if (outcome.clean === "mismatch") {
    findings.push({ code: "decode_mismatch", severity: "error", params: { case: "clean" } });
  }
  for (const result of outcome.lab) {
    if (result.match === "mismatch") {
      findings.push({ code: "decode_mismatch", severity: "error", params: { case: result.id } });
    } else if (result.match === "none") {
      findings.push({
        code: "lab_case_failed",
        severity: "warning",
        params: { case: result.id, category: result.category },
      });
    }
  }
  if (outcome.print.status === "unknown") {
    findings.push({ code: "print_size_unknown", severity: "warning", params: {} });
  }
  const advisory = outcome.advisory;
  if (advisory !== undefined && advisory.match !== "exact") {
    findings.push({
      code: "advisory_decode_failed",
      severity: "info",
      params: { decoder: advisory.decoder, result: advisory.match },
    });
  }
  return findings;
}

function shrinkLogoRatio(facts: DesignFacts): number {
  const logo = facts.logo;
  if (!logo) return 0;
  // One tap lands on a size that passes, instead of stepping down a guess at a time.
  if (logo.quietSizeRatio !== undefined && logo.quietSizeRatio > 0) {
    return Math.min(floor2(logo.quietSizeRatio), floor2(logo.sizeRatio - 0.01));
  }
  // The renderer's limit is the budget edge, which a near-budget logo already fits under.
  if (logo.maxSizeRatio !== undefined && logo.usage > THRESHOLDS.logoError) {
    return floor2(logo.maxSizeRatio);
  }
  // Covered codewords grow with the logo's area, so the side scales with the square root.
  const ratio = logo.sizeRatio * Math.sqrt(THRESHOLDS.logoWarning / Math.max(logo.usage, 1e-6));
  return Math.min(floor2(ratio), floor2(logo.sizeRatio - 0.01));
}

function deriveFixes(
  facts: DesignFacts,
  metrics: StaticMetrics,
  findings: readonly Finding[],
  outcome: DecodeOutcome,
): Fix[] {
  const fixes: Fix[] = [];
  const add = (fix: Fix): void => {
    if (!fixes.some((f) => f.code === fix.code)) fixes.push(fix);
  };
  const find = <C extends FindingCode>(code: C): Extract<Finding, { code: C }> | undefined =>
    findings.find((f): f is Extract<Finding, { code: C }> => f.code === code);
  const has = (code: FindingCode): boolean => find(code) !== undefined;
  const failed = new Set(outcome.lab.filter((r) => r.match === "none").map((r) => r.category));
  const notH = facts.ecl !== "H";
  const setEclH = (): void => {
    if (notH) add({ code: "set_ecl_h", params: {} });
  };

  if (failed.has("lighting") && metrics.worstContrast < STRONG_CONTRAST) {
    add({ code: "increase_contrast", params: { minRatio: STRONG_CONTRAST } });
  }
  if (has("contrast_too_low") || has("contrast_borderline")) {
    add({ code: "increase_contrast", params: { minRatio: THRESHOLDS.contrastWarning } });
  }
  if (has("inverted_polarity")) add({ code: "disable_inverted", params: {} });
  if (has("logo_over_budget") || has("logo_near_budget")) {
    const maxRatio = shrinkLogoRatio(facts);
    // 0 means no logo size reads quietly at this level; raising the level is the only fix.
    if (maxRatio > 0) add({ code: "shrink_logo", params: { maxRatio } });
    setEclH();
  }
  if (has("quiet_zone_small")) {
    add({ code: "increase_quiet_zone", params: { modules: THRESHOLDS.quietZone } });
  }
  if (
    (failed.has("resolution") || failed.has("optics")) &&
    facts.moduleScale < SCALE_FOR_RESOLUTION
  ) {
    add({ code: "increase_module_scale", params: { minScale: SCALE_FOR_RESOLUTION } });
  }
  if (has("module_scale_small")) {
    add({ code: "increase_module_scale", params: { minScale: THRESHOLDS.moduleScale } });
  }
  if (has("decode_failed") || failed.size > 0) setEclH();
  const printSmall = find("print_module_small");
  if (printSmall) {
    add({ code: "enlarge_print_size", params: { minSideCm: printSmall.params.minSideCm } });
  }
  return fixes;
}

function levelOf(findings: readonly Finding[]): Level {
  if (findings.some((f) => f.severity === "error")) return "red";
  if (findings.some((f) => f.severity === "warning")) return "amber";
  return "green";
}

/**
 * Red: no exact clean decode, different bytes anywhere, or a broken hard rule.
 * Amber: a lab case or a borderline static check failed.
 */
export function aggregate(facts: DesignFacts, outcome: DecodeOutcome): Verdict {
  const required =
    outcome.print.status === "estimated" ? outcome.print.estimate.moduleMm : undefined;
  const staticReport = checkStatic(facts, required);
  const findings = [...decodeFindings(outcome), ...staticReport.findings];
  return {
    level: levelOf(findings),
    passed: outcome.lab.filter((r) => r.match === "exact").length,
    total: outcome.labTotal,
    findings,
    fixes: deriveFixes(facts, staticReport.metrics, findings, outcome),
  };
}
