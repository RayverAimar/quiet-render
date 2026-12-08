import { expect, test } from "vitest";
import { DEFAULT_OUTPUT, type OutputSettings, sizeLabel } from "../../../design/output";
import { translator } from "../../../i18n/catalog";
import { codeSideMm, inUnit, measures, widthForCode } from "./measure";

const framed = { widthModules: 44, symbolModules: 33, aspect: 0.88 };
const plain = { widthModules: 33, symbolModules: 33, aspect: 1 };
const cm = (value: number, marginMm = 5): OutputSettings => ({
  ...DEFAULT_OUTPUT,
  unit: "cm",
  cm: value,
  marginMm,
});

test("the code, the sticker and the PDF page are told apart", () => {
  const m = measures(cm(6), framed, "pdf");
  expect(m.code).toBeCloseTo(45);
  expect(m.sticker.width).toBe(60);
  expect(m.sticker.height).toBeCloseTo(68.18, 1);
  expect(m.page?.width).toBe(70);
  expect(m.framed).toBe(true);
  expect(measures(cm(6), plain, "png")).toMatchObject({ code: 60, page: undefined, framed: false });
});

test("without a margin the PDF page is the width that was typed", () => {
  expect(measures(cm(6, 0), plain, "pdf").page).toEqual({ width: 60, height: 60 });
});

test("pixels are measured at the chosen DPI, the same way in both units", () => {
  const px: OutputSettings = { ...DEFAULT_OUTPUT, unit: "px", px: 472, dpi: 300 };
  const same: OutputSettings = { ...DEFAULT_OUTPUT, unit: "cm", cm: 3.996 };
  expect(codeSideMm(px, plain)).toBeCloseTo(codeSideMm(same, plain), 1);
});

test("the safe width is given in the unit the width was typed in", () => {
  expect(widthForCode(21, cm(6), plain)).toBe(2.1);
  expect(widthForCode(21, cm(6), framed)).toBe(2.8);
  const px: OutputSettings = { ...DEFAULT_OUTPUT, unit: "px", dpi: 254 };
  expect(widthForCode(24.2, px, plain)).toBe(250);
  expect(inUnit(25.4, px)).toBe(254);
  expect(sizeLabel(translator("en"), cm(5.5))).toBe("5.5\u00a0cm");
  expect(sizeLabel(translator("en"), px, 300)).toBe("300\u00a0px");
});
