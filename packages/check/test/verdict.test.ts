import { describe, expect, test } from "vitest";
import type { FindingCode, FixCode } from "../src/codes";
import { parseHex } from "../src/color";
import { PRINT_LADDER } from "../src/lab";
import { estimatePrintSize, type PrintResult } from "../src/print";
import type { DesignFacts } from "../src/static";
import { aggregate, type DecodeOutcome, type LabResult, type Level } from "../src/verdict";

const facts: DesignFacts = {
  foreground: [parseHex("#000")],
  background: parseHex("#fff"),
  quietZone: 4,
  moduleScale: 1,
  ecl: "M",
  totalModules: 65,
};
const pass = (id: LabResult["id"], category: LabResult["category"] = "optics"): LabResult => ({
  id,
  category,
  match: "exact",
});
const fail = (id: LabResult["id"], category: LabResult["category"]): LabResult => ({
  id,
  category,
  match: "none",
});
const allPass: DecodeOutcome = {
  clean: "exact",
  lab: [pass("defocus"), pass("motion")],
  labTotal: 2,
  print: { status: "skipped" },
};
const estimated = (totalModules: number, pixelsPerModule: number): PrintResult => ({
  status: "estimated",
  estimate: estimatePrintSize(totalModules, pixelsPerModule),
});

interface Row {
  readonly name: string;
  readonly facts?: Partial<DesignFacts>;
  readonly outcome?: Partial<DecodeOutcome>;
  readonly level: Level;
  readonly findings: FindingCode[];
  readonly fixes: FixCode[];
  readonly passed?: number;
}

const rows: Row[] = [
  { name: "everything passes", level: "green", findings: [], fixes: [] },
  {
    name: "clean decode fails",
    outcome: { clean: "none", lab: [] },
    level: "red",
    findings: ["decode_failed"],
    fixes: ["set_ecl_h"],
    passed: 0,
  },
  {
    name: "clean decode reads other bytes",
    outcome: { clean: "mismatch", lab: [] },
    level: "red",
    findings: ["decode_mismatch"],
    fixes: [],
  },
  {
    name: "a lab case reads other bytes",
    outcome: { lab: [pass("defocus"), { id: "motion", category: "optics", match: "mismatch" }] },
    level: "red",
    findings: ["decode_mismatch"],
    fixes: [],
    passed: 1,
  },
  {
    name: "a lighting case fails at moderate contrast",
    facts: { foreground: [parseHex("#666")] },
    outcome: { lab: [pass("defocus"), fail("motion", "lighting")] },
    level: "amber",
    findings: ["lab_case_failed"],
    fixes: ["increase_contrast", "set_ecl_h"],
    passed: 1,
  },
  {
    name: "a lighting case fails at strong contrast and level H",
    facts: { ecl: "H" },
    outcome: { lab: [pass("defocus"), fail("motion", "lighting")] },
    level: "amber",
    findings: ["lab_case_failed"],
    fixes: [],
  },
  {
    name: "a resolution case fails with shrunken modules",
    facts: { moduleScale: 0.8, ecl: "H" },
    outcome: { lab: [fail("defocus", "resolution"), pass("motion")] },
    level: "amber",
    findings: ["lab_case_failed"],
    fixes: ["increase_module_scale"],
  },
  {
    name: "borderline contrast alone",
    facts: { foreground: [parseHex("#777")] },
    level: "amber",
    findings: ["contrast_borderline"],
    fixes: ["increase_contrast"],
  },
  {
    name: "contrast under 3 is red even when everything decodes",
    facts: { foreground: [parseHex("#999")] },
    level: "red",
    findings: ["contrast_too_low"],
    fixes: ["increase_contrast"],
  },
  {
    name: "inverted",
    facts: { foreground: [parseHex("#fff")], background: parseHex("#000") },
    level: "amber",
    findings: ["inverted_polarity"],
    fixes: ["disable_inverted"],
  },
  {
    name: "logo over budget at level M",
    facts: { logo: { usage: 1.4, sizeRatio: 0.25 } },
    level: "red",
    findings: ["logo_over_budget"],
    fixes: ["shrink_logo", "set_ecl_h"],
  },
  {
    name: "quiet zone and module scale",
    facts: { quietZone: 1, moduleScale: 0.7 },
    level: "amber",
    findings: ["quiet_zone_small", "module_scale_small"],
    fixes: ["increase_quiet_zone", "increase_module_scale"],
  },
  {
    name: "print too small for the measured design",
    facts: { printSideMm: 30 },
    outcome: { print: estimated(65, 2) },
    level: "amber",
    findings: ["print_module_small"],
    fixes: ["enlarge_print_size"],
  },
  {
    name: "no ladder rung decoded",
    outcome: { print: { status: "unknown" } },
    level: "amber",
    findings: ["print_size_unknown"],
    fixes: [],
  },
  {
    name: "jsQR disagreeing is info only",
    facts: { background: null },
    outcome: { advisory: { decoder: "jsqr", match: "none" } },
    level: "green",
    findings: ["advisory_decode_failed", "transparent_background"],
    fixes: [],
  },
];

describe("verdict table", () => {
  test.each(rows.map((row) => [row.name, row] as const))("%s", (_, row) => {
    const verdict = aggregate({ ...facts, ...row.facts }, { ...allPass, ...row.outcome });
    expect(verdict.level).toBe(row.level);
    expect(verdict.findings.map((f) => f.code)).toEqual(row.findings);
    expect(verdict.fixes.map((f) => f.code)).toEqual(row.fixes);
    if (row.passed !== undefined) expect(verdict.passed).toBe(row.passed);
    expect(verdict.total).toBe(2);
  });
});

describe("fix parameters", () => {
  test("shrink_logo uses the renderer's limit when given", () => {
    const verdict = aggregate(
      { ...facts, ecl: "H", logo: { usage: 1.2, sizeRatio: 0.3, maxSizeRatio: 0.184 } },
      allPass,
    );
    expect(verdict.fixes).toEqual([{ code: "shrink_logo", params: { maxRatio: 0.18 } }]);
  });

  test("shrink_logo otherwise scales the side by the square root of the overuse", () => {
    const verdict = aggregate(
      { ...facts, ecl: "H", logo: { usage: 1.7, sizeRatio: 0.3 } },
      allPass,
    );
    expect(verdict.fixes).toEqual([{ code: "shrink_logo", params: { maxRatio: 0.21 } }]);
  });

  test.each([
    [0.9, 0.27],
    [0.85, 0.25],
  ])("a near-budget logo shrinks below its size (usage %s)", (usage, maxSizeRatio) => {
    const verdict = aggregate(
      { ...facts, ecl: "H", logo: { usage, sizeRatio: 0.25, maxSizeRatio } },
      allPass,
    );
    expect(verdict.fixes).toEqual([{ code: "shrink_logo", params: { maxRatio: 0.24 } }]);
  });

  test("shrink_logo lands on the quiet size in one step when the renderer found it", () => {
    const verdict = aggregate(
      {
        ...facts,
        ecl: "H",
        logo: { usage: 1.3, sizeRatio: 0.15, maxSizeRatio: 0.14, quietSizeRatio: 0.097 },
      },
      allPass,
    );
    expect(verdict.fixes).toEqual([{ code: "shrink_logo", params: { maxRatio: 0.09 } }]);
  });

  test("no shrink_logo when no logo size reads, only a higher level", () => {
    const verdict = aggregate(
      {
        ...facts,
        ecl: "L",
        logo: { usage: 2, sizeRatio: 0.2, maxSizeRatio: 0, quietSizeRatio: 0 },
      },
      allPass,
    );
    expect(verdict.fixes).toEqual([{ code: "set_ecl_h", params: {} }]);
  });

  test("a lighting failure asks for strong contrast before the borderline floor", () => {
    const verdict = aggregate(
      { ...facts, ecl: "H", foreground: [parseHex("#777")] },
      { ...allPass, lab: [fail("defocus", "lighting"), pass("motion")] },
    );
    expect(verdict.fixes).toEqual([{ code: "increase_contrast", params: { minRatio: 7 } }]);
  });

  test("enlarge_print_size carries the measured minimum side", () => {
    const verdict = aggregate(
      { ...facts, printSideMm: 30 },
      { ...allPass, print: estimated(65, 2) },
    );
    expect(verdict.fixes).toEqual([{ code: "enlarge_print_size", params: { minSideCm: 4.2 } }]);
  });

  test("shrink_logo never rounds the renderer's limit below itself", () => {
    const verdict = aggregate(
      { ...facts, ecl: "H", logo: { usage: 1.2, sizeRatio: 0.3, maxSizeRatio: 0.29 } },
      allPass,
    );
    expect(verdict.fixes).toEqual([{ code: "shrink_logo", params: { maxRatio: 0.29 } }]);
  });

  test("printing at the estimated size is enough", () => {
    for (let version = 1; version <= 40; version++) {
      for (const quietZone of [0, 1, 2, 4]) {
        const totalModules = 17 + 4 * version + 2 * quietZone;
        for (const rung of PRINT_LADDER) {
          const print = estimated(totalModules, rung);
          if (print.status !== "estimated") throw new Error("expected an estimate");
          const printSideMm = print.estimate.minSideCm * 10;
          const verdict = aggregate({ ...facts, totalModules, printSideMm }, { ...allPass, print });
          expect(verdict.findings, `${totalModules} modules at ${rung}`).toEqual([]);
        }
      }
    }
  });

  test("a print below the estimate asks for the estimate's side", () => {
    const print = estimated(43, 2.2);
    const verdict = aggregate(
      { ...facts, totalModules: 43, printSideMm: 29 },
      { ...allPass, print },
    );
    expect(verdict.findings).toEqual([
      {
        code: "print_module_small",
        severity: "warning",
        params: { moduleMm: 0.67, minModuleMm: 0.7, minSideCm: 3 },
      },
    ]);
    expect(verdict.fixes).toEqual([{ code: "enlarge_print_size", params: { minSideCm: 3 } }]);
  });

  test("lab failures are listed with their case and category", () => {
    const verdict = aggregate(facts, {
      ...allPass,
      lab: [fail("glare", "lighting"), pass("motion")],
    });
    expect(verdict.findings[0]).toEqual({
      code: "lab_case_failed",
      severity: "warning",
      params: { case: "glare", category: "lighting" },
    });
  });
});
