import { describe, expect, it } from "vitest";
import {
  CAUTION_ORDER,
  cautionRank,
  checkText,
  HIDDEN_CHARACTER_CODES,
  hiddenKindOf,
  splitInvisible,
  WARNING_CODES,
  WARNING_SEVERITY,
} from "../src";

const markers = (value: string) =>
  splitInvisible(value).flatMap((piece) => ("codePoint" in piece ? [piece.codePoint] : []));

describe("splitInvisible", () => {
  it("splits flagged characters out, keeping emoji joiners and layout breaks", () => {
    expect(splitInvisible("a‮b​c\n👩‍💻")).toEqual([
      { at: 0, text: "a" },
      { at: 1, codePoint: "U+202E" },
      { at: 2, text: "b" },
      { at: 3, codePoint: "U+200B" },
      { at: 4, text: "c\n👩‍💻" },
    ]);
    expect(splitInvisible("Hola, mundo")).toEqual([{ at: 0, text: "Hola, mundo" }]);
  });

  it.each([
    ["pay‍pal.com", "U+200D"],
    ["pay‌pal.com", "U+200C"],
    ["hola\u{E0041}\u{E0042}", "U+E0041"],
    ["línea oculta", "U+2028"],
    ["párrafo oculto", "U+2029"],
  ])("reveals in %j what checkText reports", (value, codePoint) => {
    expect(markers(value)).toContain(codePoint);
    const { issues, warnings } = checkText("payload", value, false);
    expect(issues.length + warnings.length).toBeGreaterThan(0);
  });

  it("leaves joiners that spell an emoji, a flag or a joining script", () => {
    expect(markers("🏳️‍🌈 🏴󠁧󠁢󠁳󠁣󠁴󠁿 क्‍ष")).toEqual([]);
  });

  it("keeps offsets in UTF-16 units across astral characters", () => {
    const value = "😀​x";
    const [, hidden] = splitInvisible(value);
    expect(hidden).toEqual({ at: 2, codePoint: "U+200B" });
  });
});

describe("hidden character codes", () => {
  it("name a kind for the text and url codes, and nothing else", () => {
    expect(hiddenKindOf("text.bidi_control")).toBe("bidi_control");
    expect(hiddenKindOf("url.invisible_characters")).toBe("invisible");
    expect(hiddenKindOf("url.long")).toBeUndefined();
    expect(HIDDEN_CHARACTER_CODES.has("text.invisible_character")).toBe(true);
  });
});

describe("caution order", () => {
  it("ranks every caution-level warning, and only those", () => {
    const warn = WARNING_CODES.filter((code) => WARNING_SEVERITY[code] === "warn");
    expect([...CAUTION_ORDER].sort()).toEqual(warn.sort());
  });

  it("puts a local host before a missing https and anything unranked last", () => {
    expect(cautionRank("url.local_host")).toBeLessThan(cautionRank("url.insecure_http"));
    expect(cautionRank("url.reencoded")).toBe(CAUTION_ORDER.length);
  });
});

it("checkText names every distinct hidden character, once each", () => {
  const { warnings } = checkText("payload", "a\u200Db\u{E0041}c\u200Dd", true);
  expect(warnings).toEqual([
    expect.objectContaining({ params: { codePoint: "U+200D" } }),
    expect.objectContaining({ params: { codePoint: "U+E0041" } }),
  ]);
});
