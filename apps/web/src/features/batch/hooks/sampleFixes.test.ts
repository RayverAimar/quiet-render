import type { CheckReport, Fix } from "@quiet-render/check";
import { expect, test } from "vitest";
import type { Sample } from "../rows/analyze";
import { sampleFixes } from "./sampleFixes";
import type { SampleCheck } from "./useSampleChecks";

function checked(...fixes: Fix[]): SampleCheck {
  const report = { verdict: { fixes } } as unknown as CheckReport;
  return { sample: {} as Sample, check: { status: "done", report } };
}

test("each kind of fix appears once, taken at the reach that satisfies every sample", () => {
  const fixes = sampleFixes([
    checked(
      { code: "enlarge_print_size", params: { minSideCm: 2 } },
      { code: "shrink_logo", params: { maxRatio: 0.2 } },
    ),
    checked(
      { code: "enlarge_print_size", params: { minSideCm: 3.5 } },
      { code: "shrink_logo", params: { maxRatio: 0.15 } },
      { code: "set_ecl_h", params: {} },
    ),
  ]);
  expect(fixes).toEqual([
    { code: "enlarge_print_size", params: { minSideCm: 3.5 } },
    { code: "shrink_logo", params: { maxRatio: 0.15 } },
    { code: "set_ecl_h", params: {} },
  ]);
});

test("samples still being checked bring no fixes", () => {
  expect(sampleFixes([{ sample: {} as Sample, check: { status: "idle" } }])).toEqual([]);
});
