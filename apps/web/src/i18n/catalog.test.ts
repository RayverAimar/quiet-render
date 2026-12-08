import type { Finding, FindingCode, Fix, FixCode } from "@quiet-render/check";
import { ISSUE_CODES, WARNING_CODES } from "@quiet-render/payloads";
import { describe, expect, test } from "vitest";
import { translator } from "./catalog";
import { LOCALES, type Messages, placeholders } from "./define";
import { describeFinding, describeFix, describeIssue, describeWarning } from "./describe";
import { findings, fixes } from "./messages/check";
import { issues, warnings } from "./messages/payloads";

// Exhaustive by type: a new code in @quiet-render/check fails to compile here until it is listed.
const modules = import.meta.glob<Record<string, unknown>>(
  [
    "./messages/*.ts",
    "../{content,design}/messages.ts",
    "../features/*/messages.ts",
    "../features/*/messages/*.ts",
  ],
  { eager: true },
);

const isMessages = (value: unknown): value is Messages =>
  typeof value === "object" && value !== null && "namespace" in value && "dict" in value;

const groups: readonly Messages[] = Object.values(modules).flatMap((module) =>
  Object.values(module).filter(isMessages),
);

const FINDING_CODES = Object.keys({
  decode_failed: true,
  decode_mismatch: true,
  lab_case_failed: true,
  contrast_too_low: true,
  contrast_borderline: true,
  inverted_polarity: true,
  quiet_zone_small: true,
  module_scale_small: true,
  logo_over_budget: true,
  logo_near_budget: true,
  print_module_small: true,
  print_size_unknown: true,
  transparent_background: true,
  advisory_decode_failed: true,
} satisfies Record<FindingCode, true>) as FindingCode[];

const FIX_CODES = Object.keys({
  increase_contrast: true,
  set_ecl_h: true,
  shrink_logo: true,
  increase_quiet_zone: true,
  increase_module_scale: true,
  disable_inverted: true,
  enlarge_print_size: true,
} satisfies Record<FixCode, true>) as FixCode[];

describe("catalog", () => {
  test("every group has a namespace of its own", () => {
    const namespaces = groups.map((group) => group.namespace);
    expect(namespaces).toEqual(expect.arrayContaining(["app", "issue", "warning", "create"]));
    expect(new Set(namespaces).size).toBe(namespaces.length);
  });

  test.each(groups.map((group) => [group.namespace, group] as const))(
    "%s has the same keys and placeholders in every locale",
    (_, group) => {
      const reference = group.dict.es;
      for (const locale of LOCALES) {
        const dict = group.dict[locale];
        expect(Object.keys(dict).sort()).toEqual(Object.keys(reference).sort());
        for (const [key, text] of Object.entries(dict)) {
          expect(text.trim(), `${group.namespace}:${key} (${locale})`).not.toBe("");
          expect(placeholders(text), `${group.namespace}:${key} (${locale})`).toEqual(
            placeholders(reference[key] ?? ""),
          );
        }
      }
    },
  );
});

describe.each(LOCALES)("engine codes in %s", (locale) => {
  const t = translator(locale);

  test.each([
    ["issue", ISSUE_CODES, issues],
    ["warning", WARNING_CODES, warnings],
    ["finding", FINDING_CODES, findings],
    ["fix", FIX_CODES, fixes],
  ] as const)("every %s code has a translation", (_, codes, group) => {
    const translated = group.dict[locale] as Readonly<Record<string, string>>;
    const missing = codes.filter((code) => !translated[code]?.trim());
    expect(missing).toEqual([]);
    expect(Object.keys(translated).sort()).toEqual([...codes].sort());
  });

  test("messages fill every placeholder from the code's params", () => {
    const samples = [
      describeIssue(t, { field: "ssid", code: "too_long", params: { max: 32 } }),
      describeWarning(t, {
        field: "url",
        code: "url.confusable_host",
        severity: "danger",
        params: { label: "урс", looksLike: "ypc" },
      }),
      describeFinding(t, {
        code: "lab_case_failed",
        severity: "warning",
        params: { case: "low_light", category: "lighting" },
      } satisfies Finding),
      describeFinding(t, {
        code: "contrast_too_low",
        severity: "error",
        params: { ratio: 2.41, paint: "eye", index: 0, min: 3 },
      } satisfies Finding),
      describeFinding(t, {
        code: "module_scale_small",
        severity: "warning",
        params: { scale: 0.7, min: 0.75 },
      } satisfies Finding),
      describeFinding(t, {
        code: "advisory_decode_failed",
        severity: "info",
        params: { decoder: "jsqr", result: "none" },
      } satisfies Finding),
      describeFix(t, { code: "shrink_logo", params: { maxRatio: 0.18 } } satisfies Fix),
    ];
    for (const sample of samples) expect(sample).not.toMatch(/[{}]|low_light|lighting|:\w+_/);
  });
});

test("a contrast finding shows the ratio with the one decimal the colour readout uses", () => {
  const text = describeFinding(translator("en"), {
    code: "contrast_too_low",
    severity: "error",
    params: { ratio: 1.36, paint: "foreground", index: 0, min: 3 },
  } satisfies Finding);
  expect(text).toContain(" 1.3:1");
});

describe("quiet zone wording", () => {
  const finding = (modules: number): Finding => ({
    code: "quiet_zone_small",
    severity: "warning",
    params: { modules, min: 4 },
  });

  test("one module reads singular in both languages", () => {
    expect(describeFinding(translator("es"), finding(1))).toContain("es de 1 módulo.");
    expect(describeFinding(translator("en"), finding(1))).toContain("is 1 module.");
  });

  test("several modules read plural", () => {
    expect(describeFinding(translator("es"), finding(2))).toContain("es de 2 módulos.");
  });
});
