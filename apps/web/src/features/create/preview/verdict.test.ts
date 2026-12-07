import type { Finding, Verdict } from "@quiet-render/check";
import { expect, test } from "vitest";
import { exportGate, shownVerdict } from "./verdict";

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

test("a dangerous link keeps the verdict from green", () => {
  expect(shownVerdict(verdict("green"), true)).toEqual({ level: "amber", cause: "risky" });
  expect(shownVerdict(verdict("green"), false)).toEqual({ level: "green", cause: "clean" });
  expect(shownVerdict(verdict("red", [finding("decode_failed")]), true).level).toBe("red");
});

test("a transparent background is judged on white, so it never shows as green", () => {
  const transparent: Finding = { code: "transparent_background", severity: "info", params: {} };
  expect(shownVerdict(verdict("green", [transparent]), false)).toEqual({
    level: "amber",
    cause: "transparent",
  });
});

test("a red verdict names its cause, and only a failed decode is called unreadable", () => {
  const cause = (...codes: Parameters<typeof finding>[0][]) =>
    shownVerdict(verdict("red", codes.map(finding)), false).cause;
  expect(cause("contrast_too_low")).toBe("contrast");
  expect(cause("logo_over_budget")).toBe("logo");
  expect(cause("contrast_too_low", "decode_failed")).toBe("unreadable");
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
