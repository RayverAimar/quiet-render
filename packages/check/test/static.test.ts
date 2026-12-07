import { describe, expect, test } from "vitest";
import type { FindingCode } from "../src/codes";
import { parseHex } from "../src/color";
import { checkStatic, type DesignFacts } from "../src/static";
import { CheckInputError } from "../src/validate";

const base: DesignFacts = {
  foreground: [parseHex("#000000")],
  background: parseHex("#ffffff"),
  quietZone: 4,
  moduleScale: 1,
  ecl: "M",
  totalModules: 65,
};
const codes = (facts: Partial<DesignFacts>, required?: number): FindingCode[] =>
  checkStatic({ ...base, ...facts }, required).findings.map((f) => f.code);

describe("static checks", () => {
  test.each<[string, Partial<DesignFacts>, FindingCode[]]>([
    ["black on white", {}, []],
    ["mid grey #777 is borderline", { foreground: [parseHex("#777777")] }, ["contrast_borderline"]],
    ["light grey #999 is too low", { foreground: [parseHex("#999999")] }, ["contrast_too_low"]],
    [
      "the lightest gradient stop decides",
      { foreground: [parseHex("#000000"), parseHex("#1d3a8a"), parseHex("#aaaaaa")] },
      ["contrast_too_low"],
    ],
    [
      "a light eye paint decides",
      { eyes: [parseHex("#000"), parseHex("#888")] },
      ["contrast_borderline"],
    ],
    [
      "light on dark is inverted",
      { foreground: [parseHex("#ffffff")], background: parseHex("#000000") },
      ["inverted_polarity"],
    ],
    ["transparent is judged on white", { background: null }, ["transparent_background"]],
    ["quiet zone under 4", { quietZone: 2 }, ["quiet_zone_small"]],
    ["quiet zone of 4 is fine", { quietZone: 4 }, []],
    ["module scale under 0.75", { moduleScale: 0.7 }, ["module_scale_small"]],
    ["logo at 0.9 of the budget", { logo: { usage: 0.9, sizeRatio: 0.2 } }, ["logo_near_budget"]],
    ["logo over the budget", { logo: { usage: 1.3, sizeRatio: 0.25 } }, ["logo_over_budget"]],
    ["logo well within", { logo: { usage: 0.5, sizeRatio: 0.15 } }, []],
    ["65 modules on 2 cm is 0.31 mm", { printSideMm: 20 }, ["print_module_small"]],
    ["65 modules on 4 cm is 0.62 mm", { printSideMm: 40 }, []],
  ])("%s", (_, facts, expected) => {
    expect(codes(facts)).toEqual(expected);
  });

  test("severity follows the WCAG bands", () => {
    const at = (hex: string) => checkStatic({ ...base, foreground: [parseHex(hex)] }).findings[0];
    expect(at("#999999")?.severity).toBe("error");
    expect(at("#777777")?.severity).toBe("warning");
    expect(at("#777777")?.params).toEqual({ ratio: 4.48, paint: "foreground", index: 0, min: 4.5 });
  });

  test("the print estimate raises the module floor", () => {
    expect(codes({ printSideMm: 30 })).toEqual([]);
    const report = checkStatic({ ...base, printSideMm: 30 }, 0.6);
    expect(report.findings).toEqual([
      {
        code: "print_module_small",
        severity: "warning",
        params: { moduleMm: 0.46, minModuleMm: 0.6, minSideCm: 3.9 },
      },
    ]);
    expect(report.metrics.moduleMm).toBe(0.46);
  });

  test("metrics name the worst pair", () => {
    const { metrics } = checkStatic({
      ...base,
      foreground: [parseHex("#000"), parseHex("#555")],
      eyes: [parseHex("#666")],
    });
    expect(metrics.worstPaint).toBe("eye");
    expect(metrics.worstIndex).toBe(0);
    expect(metrics.worstContrast).toBeCloseTo(5.74, 2);
    expect(metrics.inverted).toBe(false);
  });

  test.each<[string, unknown]>([
    ["no foreground paint", { foreground: [] }],
    ["a NaN channel", { foreground: [{ r: Number.NaN, g: 0, b: 0 }] }],
    ["a channel over 255", { eyes: [{ r: 0, g: 300, b: 0 }] }],
    ["a fractional background channel", { background: { r: 0.5, g: 0, b: 0 } }],
    ["an unknown level", { ecl: "X" }],
    ["a NaN quiet zone", { quietZone: Number.NaN }],
    ["a negative module scale", { moduleScale: -1 }],
    ["a NaN logo usage", { logo: { usage: Number.NaN, sizeRatio: 0.2 } }],
    ["an infinite logo size", { logo: { usage: 0.5, sizeRatio: Number.POSITIVE_INFINITY } }],
    ["a NaN print side", { printSideMm: Number.NaN }],
    ["a zero print side", { printSideMm: 0 }],
    ["no modules", { totalModules: 0 }],
  ])("%s is rejected", (_, override) => {
    const facts = { ...base, ...(override as Partial<DesignFacts>) };
    expect(() => checkStatic(facts)).toThrow(CheckInputError);
  });
});
