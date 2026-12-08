import { describe, expect, it } from "vitest";
import {
  checkText,
  ISSUE_CODES,
  removeInvisible,
  text,
  WARNING_CODES,
  WARNING_SEVERITY,
} from "../src";

describe("checkText", () => {
  it.each([
    "Hola, ¿cómo estás? ñandú",
    "👨‍👩‍👧 familia",
    "🏳️‍🌈",
    "👍🏽 ok",
    "🏴󠁧󠁢󠁳󠁣󠁴󠁿 Escocia",
    "मित्र्‍ता",
    "می‌خواهم",
    "línea 1\nlínea 2\ttab",
  ])("accepts %j in a multiline field", (value) => {
    const result = checkText("f", value, true);
    expect(result.issues).toEqual([]);
    expect(result.warnings).toEqual([]);
  });

  it.each([
    ["a\u202Eb", "text.bidi_control", "U+202E"],
    ["a\u2066b\u2069", "text.bidi_control", "U+2066"],
    ["a\u0000b", "text.control_character", "U+0000"],
    ["a\u0085b", "text.control_character", "U+0085"],
  ])("rejects %j", (value, code, codePoint) => {
    expect(checkText("f", value, true).issues[0]).toEqual({
      field: "f",
      code,
      params: { codePoint },
    });
  });

  it.each([
    ["pay\u200Bpal", "text.invisible_character", "U+200B"],
    ["a\u200Db", "text.invisible_character", "U+200D"],
    ["👍\u200D", "text.invisible_character", "U+200D"],
    ["a\u200Cb", "text.invisible_character", "U+200C"],
    ["\uFEFFhola", "text.invisible_character", "U+FEFF"],
    ["a\u00ADb", "text.invisible_character", "U+00AD"],
    ["a\u3164b", "text.invisible_character", "U+3164"],
    ["a\u{E0041}b", "text.invisible_character", "U+E0041"],
    ["a\u200Fb", "text.bidi_mark", "U+200F"],
  ])("warns about %j", (value, code, codePoint) => {
    expect(checkText("f", value, true).warnings).toEqual([
      { field: "f", code, severity: "warn", params: { codePoint } },
    ]);
  });

  it("rejects newlines and tabs in single-line fields", () => {
    expect(checkText("f", "a\nb\u2028", false).issues).toEqual([
      { field: "f", code: "text.newline_not_allowed" },
    ]);
    expect(checkText("f", "a\tb", false).issues).toEqual([
      { field: "f", code: "text.control_character", params: { codePoint: "U+0009" } },
    ]);
  });
});

describe("text", () => {
  it("passes text through unchanged", () => {
    const value = "Menú del día:\n- Ceviche 🐟\n- Ají de gallina";
    expect(text.build({ text: value })).toEqual({ payload: value, warnings: [] });
    expect(text.parse(value)).toEqual({ text: value });
  });

  it("requires content", () => {
    expect(text.validate({ text: "  " })).toEqual([{ field: "text", code: "required" }]);
  });

  it.each(["https://ejemplo.pe", "WIFI:T:WPA;S:x;P:12345678;;", "tel:123", "www.ejemplo.pe"])(
    "warns that %j will not be shown as text",
    (value) => {
      expect(text.build({ text: value }).warnings).toEqual([
        { field: "text", code: "text.interpreted_as_other_type", severity: "warn" },
      ]);
    },
  );
});

describe("code catalog", () => {
  it("has unique, namespaced codes", () => {
    expect(new Set(ISSUE_CODES).size).toBe(ISSUE_CODES.length);
    for (const code of [...ISSUE_CODES, ...WARNING_CODES]) {
      expect(code).toMatch(/^[a-z_]+(?:\.[a-z0-9_]+)?$/);
    }
    expect(
      WARNING_CODES.every((c) => ["info", "warn", "danger"].includes(WARNING_SEVERITY[c])),
    ).toBe(true);
  });
});

describe("removeInvisible", () => {
  it("drops what checkText flags and keeps emoji joiners and allowed line breaks", () => {
    expect(removeInvisible("pago\u202e.exe\u200b", false)).toBe("pago.exe");
    expect(removeInvisible("👨‍👩‍👧 a\nb", true)).toBe("👨‍👩‍👧 a\nb");
    expect(removeInvisible("a\nb", false)).toBe("ab");
    for (const value of ["x\u200ey", "\u0007bell", "a\u2066b\u2069"]) {
      const clean = removeInvisible(value, false);
      expect(checkText("f", clean, false)).toEqual({ issues: [], warnings: [] });
    }
  });
});
