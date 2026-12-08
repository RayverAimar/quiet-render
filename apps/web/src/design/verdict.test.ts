import type { Finding, Verdict } from "@quiet-render/check";
import { expect, test } from "vitest";
import {
  amberReason,
  type ContentConcern,
  NO_CONCERN as calm,
  exportGate,
  shownVerdict,
} from "./verdict";

function verdict(level: Verdict["level"], findings: Finding[] = []): Verdict {
  return { level, passed: 0, total: 14, findings, fixes: [] };
}

const finding = (code: "decode_failed" | "contrast_too_low" | "logo_over_budget"): Finding =>
  code === "contrast_too_low"
    ? {
        code,
        severity: "error",
        params: { ratio: 2.85, paint: "foreground", index: 0, min: 3 },
      }
    : code === "logo_over_budget"
      ? { code, severity: "error", params: { usage: 1.2 } }
      : { code, severity: "error", params: {} };

const risky: ContentConcern = { risky: true, caution: undefined };
const shortened: ContentConcern = { risky: false, caution: "url.shortener" };

test("a dangerous link keeps the verdict from green", () => {
  expect(shownVerdict(verdict("green"), risky)).toEqual({ level: "amber", cause: "risky" });
  expect(shownVerdict(verdict("green"), calm)).toEqual({ level: "green", cause: "clean" });
  expect(shownVerdict(verdict("red", [finding("decode_failed")]), risky).level).toBe("red");
});

test("a caution on the content turns a clean scan amber, and danger outranks it", () => {
  expect(shownVerdict(verdict("green"), shortened)).toEqual({ level: "amber", cause: "caution" });
  expect(shownVerdict(verdict("green"), { ...shortened, risky: true }).cause).toBe("risky");
  expect(shownVerdict(verdict("amber"), shortened).cause).toBe("unsure");
  expect(shownVerdict(verdict("red", [finding("decode_failed")]), shortened).level).toBe("red");
});

test("a transparent background is judged on white, so it never shows as green", () => {
  const transparent: Finding = { code: "transparent_background", severity: "info", params: {} };
  expect(shownVerdict(verdict("green", [transparent]), calm)).toEqual({
    level: "amber",
    cause: "transparent",
  });
});

test("a red verdict names one cause, and low contrast is named over a failed decode", () => {
  const cause = (...codes: Parameters<typeof finding>[0][]) =>
    shownVerdict(verdict("red", codes.map(finding)), calm).cause;
  expect(cause("contrast_too_low")).toBe("contrast");
  expect(cause("logo_over_budget")).toBe("logo");
  expect(cause("decode_failed")).toBe("unreadable");
  expect(cause("contrast_too_low", "decode_failed")).toBe("faint");
  expect(cause("decode_failed", "logo_over_budget")).toBe("unreadable");
});

test("an amber verdict from the print size says the code is too small", () => {
  const small: Finding = {
    code: "print_module_small",
    severity: "warning",
    params: { moduleMm: 0.2, minModuleMm: 0.4, minSideCm: 2.1 },
  };
  expect(shownVerdict(verdict("amber", [small]), calm)).toEqual({ level: "amber", cause: "small" });
  expect(shownVerdict(verdict("amber", [small]), risky).cause).toBe("risky");
});

test("green and amber files export at once", () => {
  expect(exportGate(verdict("green"))).toBe("open");
  expect(exportGate(verdict("amber"))).toBe("open");
});

test("a red file needs a second tap", () => {
  const failed: Finding = { code: "decode_failed", severity: "error", params: {} };
  expect(exportGate(verdict("red", [failed]))).toBe("confirm");
});

test("a file that reads as other content is never exported", () => {
  const mismatch: Finding = {
    code: "decode_mismatch",
    severity: "error",
    params: { case: "clean" },
  };
  expect(exportGate(verdict("red", [mismatch]))).toBe("blocked");
});

test("an amber verdict names a rule it brushes first, else the stress that failed most", () => {
  const lab = (category: "lighting" | "optics"): Finding => ({
    code: "lab_case_failed",
    severity: "warning",
    params: { case: "glare", category },
  });
  expect(amberReason(verdict("amber", [lab("optics"), lab("lighting"), lab("lighting")]))).toBe(
    "lighting",
  );
  const near: Finding = { code: "logo_near_budget", severity: "warning", params: { usage: 0.9 } };
  expect(amberReason(verdict("amber", [lab("optics"), near]))).toBe("logo");
  expect(amberReason(verdict("amber"))).toBeUndefined();
});
