import type { CheckReport, Verdict } from "@quiet-render/check";
import { expect, test } from "vitest";
import { translator } from "../i18n/catalog";
import { scanStatus } from "./status";

const green: Verdict = { level: "green", passed: 14, total: 14, findings: [], fixes: [] };
const report = { verdict: green } as CheckReport;
const done = { status: "done", report } as const;

test("a clean scan of cautioned content shows the caution, and still says it scans", () => {
  const status = scanStatus(translator("en"), done, { risky: false, caution: "url.shortener" });
  expect(status).toMatchObject({ tone: "caution", text: "Shortened link" });
  expect(status?.detail).toMatch(/^It scans/);
  expect(
    scanStatus(translator("es"), done, { risky: false, caution: "url.local_host" }),
  ).toMatchObject({
    tone: "caution",
    text: "Enlace de red local",
  });
});

test("clean content on a clean scan reads well in both languages", () => {
  const calm = { risky: false, caution: undefined };
  expect(scanStatus(translator("en"), done, calm)).toEqual({
    tone: "positive",
    text: "Scans well",
  });
  expect(scanStatus(translator("es"), done, calm)?.text).toBe("Escanea bien");
});

test("each cause is said once: the detail never repeats the label", () => {
  const calm = { risky: false, caution: undefined };
  const t = translator("en");
  const amber = { ...green, level: "amber" as const };
  const status = scanStatus(t, { status: "done", report: { verdict: amber } as CheckReport }, calm);
  expect(status?.text).toBe("May fail");
  expect(status?.detail?.startsWith(status.text)).toBe(false);
  const faint: Verdict = {
    ...green,
    level: "red",
    findings: [
      { code: "decode_failed", severity: "error", params: {} },
      {
        code: "contrast_too_low",
        severity: "error",
        params: { ratio: 1.2, paint: "eye", index: 0, min: 3 },
      },
    ],
  };
  const red = scanStatus(t, { status: "done", report: { verdict: faint } as CheckReport }, calm);
  expect(red).toMatchObject({ tone: "negative", text: "Low contrast" });
  expect(red?.detail).toMatch(/^Likely unreadable/);
});

test("“May fail” always says why, in the same line", () => {
  const calm = { risky: false, caution: undefined };
  const amber: Verdict = {
    ...green,
    level: "amber",
    findings: [
      {
        code: "lab_case_failed",
        severity: "warning",
        params: { case: "low_light", category: "lighting" },
      },
    ],
  };
  const check = { status: "done", report: { verdict: amber } as CheckReport } as const;
  expect(scanStatus(translator("es"), check, calm)).toMatchObject({
    text: "Puede fallar",
    detail: "Falla con poca luz o con reflejos.",
  });
});
