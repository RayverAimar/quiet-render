import type { Finding, Fix } from "@quiet-render/check";
import type { Issue, Warning } from "@quiet-render/payloads";
import { displayRatio } from "../lib/contrast";
import type { Translate } from "./catalog";
import { formatPercent, type MessageParams } from "./define";
import { findings, fixes, labCases, matches, paints } from "./messages/check";
import { issues, warnings } from "./messages/payloads";

export function describeIssue(t: Translate, issue: Issue): string {
  return t(issues.keys[issue.code], issue.params);
}

export function describeWarning(t: Translate, warning: Warning): string {
  return t(warnings.keys[warning.code], warning.params);
}

function findingParams(t: Translate, finding: Finding): MessageParams {
  switch (finding.code) {
    case "decode_mismatch":
    case "lab_case_failed":
      return { case: t(labCases.keys[finding.params.case]) };
    case "contrast_too_low":
    case "contrast_borderline":
      return {
        ...finding.params,
        ratio: displayRatio(finding.params.ratio),
        paint: t(paints.keys[finding.params.paint]),
      };
    case "module_scale_small":
      return {
        scale: formatPercent(t.locale, finding.params.scale),
        min: formatPercent(t.locale, finding.params.min),
      };
    case "advisory_decode_failed":
      return { decoder: finding.params.decoder, result: t(matches.keys[finding.params.result]) };
    default:
      return finding.params;
  }
}

export function describeFinding(t: Translate, finding: Finding): string {
  return t(findings.keys[finding.code], findingParams(t, finding));
}

function fixParams(t: Translate, fix: Fix): MessageParams {
  switch (fix.code) {
    case "shrink_logo":
      return { maxRatio: formatPercent(t.locale, fix.params.maxRatio) };
    case "increase_module_scale":
      return { minScale: formatPercent(t.locale, fix.params.minScale) };
    default:
      return fix.params;
  }
}

export function describeFix(t: Translate, fix: Fix): string {
  return t(fixes.keys[fix.code], fixParams(t, fix));
}
