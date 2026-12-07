import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { jsPDF } from "jspdf";
import { expect, test } from "vitest";
import {
  type CaptionFonts,
  captionFont,
  drawCaption,
  hasUnprintable,
  registerCaptionFonts,
} from "./captions";

const require = createRequire(import.meta.url);

async function font(name: string, subset: string) {
  const file = `@fontsource/instrument-sans/files/instrument-sans-${subset}-500-normal.woff`;
  return captionFont(name, new Uint8Array(await readFile(require.resolve(file))));
}

const fonts: CaptionFonts = await Promise.all([
  font("caption-latin", "latin"),
  font("caption-latin-ext", "latin-ext"),
]);

test("the two subsets cover Spanish, Central European and macron letters", () => {
  for (const text of ["Mesa ñ", "Café €", "Łódź", "Ševčík", "Ōsaka", "Ševčík"]) {
    expect(hasUnprintable(fonts, text), text).toBe(false);
  }
  expect(hasUnprintable(fonts, "日本")).toBe(true);
});

test("each subset is embedded with a Unicode map, so the caption is real text", () => {
  const pdf = new jsPDF({ unit: "mm", format: "a4", compress: false });
  registerCaptionFonts(pdf, fonts);
  pdf.setFontSize(9);
  drawCaption(pdf, fonts, "Łódź · Mesa ñ", 50, 50, 40);
  expect(pdf.getFontList()).toMatchObject({
    "caption-latin": ["normal"],
    "caption-latin-ext": ["normal"],
  });
  const source = pdf.output();
  expect(source).toMatch(/\/FontFile2/);
  expect(source.toLowerCase()).toContain("<0141>");
  expect(source.toLowerCase()).toContain("<00f1>");
});
