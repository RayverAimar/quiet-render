import type { Fix } from "@quiet-render/check";
import type { SampleCheck } from "./useSampleChecks";

/** How far a fix goes, so the one that satisfies every sample wins among those of one kind. */
function reach(fix: Fix): number {
  switch (fix.code) {
    case "increase_contrast":
      return fix.params.minRatio;
    case "shrink_logo":
      return -fix.params.maxRatio;
    case "increase_quiet_zone":
      return fix.params.modules;
    case "increase_module_scale":
      return fix.params.minScale;
    case "enlarge_print_size":
      return fix.params.minSideCm;
    case "set_ecl_h":
    case "disable_inverted":
      return 0;
  }
}

/** One fix per kind across all samples, in the order they first appear. */
export function sampleFixes(checks: readonly SampleCheck[]): Fix[] {
  const byCode = new Map<Fix["code"], Fix>();
  for (const { check } of checks) {
    if (check.status !== "done") continue;
    for (const fix of check.report.verdict.fixes) {
      const kept = byCode.get(fix.code);
      if (!kept || reach(fix) > reach(kept)) byCode.set(fix.code, fix);
    }
  }
  return [...byCode.values()];
}
