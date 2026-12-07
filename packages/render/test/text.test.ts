import { describe, expect, test } from "vitest";
import { FONTS } from "../src/generated/fonts";
import { parsePath } from "../src/geometry/path-parse";
import { FONT_IDS } from "../src/index";
import { kerningOf } from "../src/text/font";
import { missingGlyphs, textOutline } from "../src/text/text-outline";

const box = { x: 0, y: 0, width: 40, height: 6 };

function extent(d: string) {
  const xs: number[] = [];
  const ys: number[] = [];
  for (const command of parsePath(d)) {
    if (command.type === "Z") continue;
    xs.push(command.x);
    ys.push(command.y);
  }
  return {
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
    minY: Math.min(...ys),
    maxY: Math.max(...ys),
  };
}

describe("textOutline", () => {
  test.each(FONT_IDS)("%s covers Spanish text and punctuation", (font) => {
    for (const char of "¿Dónde está el niño? ¡Sí! «Año» — 50 € ÁÉÍÓÚÜÑ") {
      expect(FONTS[font].glyphs[char], char).toBeDefined();
    }
  });

  test.each(FONT_IDS)("%s stays inside its box, centred", (font) => {
    const d = textOutline("Escanea la carta", FONTS[font], box);
    const { minX, maxX, minY, maxY } = extent(d);
    expect(minX).toBeGreaterThanOrEqual(0);
    expect(maxX).toBeLessThanOrEqual(40);
    expect(minY).toBeGreaterThanOrEqual(0);
    expect(maxY).toBeLessThanOrEqual(6);
    expect(Math.abs(minX + maxX - 40)).toBeLessThan(1);
  });

  test("a long caption shrinks to the box width", () => {
    const { minX, maxX } = extent(textOutline("W".repeat(32), FONTS["bricolage-grotesque"], box));
    expect(maxX - minX).toBeLessThanOrEqual(40);
    expect(maxX - minX).toBeGreaterThan(30);
  });

  test("applies kerning", () => {
    const font = FONTS["bricolage-grotesque"];
    expect(kerningOf(font, "A", "V")).toBeLessThan(0);
    expect(kerningOf(font, "H", "H")).toBe(0);
    expect(kerningOf(FONTS["dm-mono"], "A", "V")).toBe(0);
  });

  test("draws an unknown character as a question mark", () => {
    expect(textOutline("日", FONTS.newsreader, box)).toBe(textOutline("?", FONTS.newsreader, box));
  });

  test("blank text draws nothing", () => {
    expect(textOutline("", FONTS["dm-mono"], box)).toBe("");
    expect(textOutline("   ", FONTS["dm-mono"], box)).toBe("");
  });

  test("is deterministic", () => {
    expect(textOutline("Mesa 12", FONTS.newsreader, box)).toBe(
      textOutline("Mesa 12", FONTS.newsreader, box),
    );
  });
});

describe("missingGlyphs", () => {
  test.each(FONT_IDS)("%s has every glyph of Spanish text", (font) => {
    expect(missingGlyphs("¿Dónde está el niño? «Año» 50 €", FONTS[font])).toEqual([]);
  });

  test("lists each missing character once, in order", () => {
    expect(missingGlyphs("Łódź 日本 Łódź 😀", FONTS["dm-mono"])).toEqual([
      "Ł",
      "ź",
      "日",
      "本",
      "😀",
    ]);
  });

  test("composes decomposed accents before looking them up", () => {
    expect(missingGlyphs("Jose\u0301", FONTS.newsreader)).toEqual([]);
  });
});
