import { expect, test } from "vitest";
import {
  cappedDpi,
  DEFAULT_OUTPUT,
  parseOutput,
  pixelSize,
  purposeOf,
  sharperOutput,
  widthMm,
} from "./output";

test("5 cm at 300 DPI is 591 pixels", () => {
  expect(pixelSize({ ...DEFAULT_OUTPUT, unit: "cm", cm: 5, dpi: 300 })).toEqual({
    width: 591,
    dpi: 591 / (50 / 25.4),
  });
});

test("a pixel size keeps its DPI and reports the width on paper", () => {
  const output = { ...DEFAULT_OUTPUT, unit: "px" as const, px: 600, dpi: 300 };
  expect(pixelSize(output)).toEqual({ width: 600, dpi: 300 });
  expect(widthMm(output)).toBeCloseTo(50.8);
  expect(purposeOf(output)).toBe("screen");
});

test("a poster keeps its physical size at a lower density", () => {
  const { width, dpi } = pixelSize({ ...DEFAULT_OUTPUT, unit: "cm", cm: 100, dpi: 300 });
  expect(width).toBe(4096);
  expect((width / dpi) * 25.4).toBeCloseTo(1000);
});

test("the capped density is reported only when the cap lowers it", () => {
  expect(cappedDpi({ ...DEFAULT_OUTPUT, unit: "cm", cm: 100, dpi: 300 })).toBe(104);
  expect(cappedDpi({ ...DEFAULT_OUTPUT, unit: "cm", cm: 5, dpi: 300 })).toBeUndefined();
  expect(cappedDpi({ ...DEFAULT_OUTPUT, unit: "cm", cm: 34.6, dpi: 300 })).toBeUndefined();
  expect(cappedDpi({ ...DEFAULT_OUTPUT, unit: "px", px: 4096, dpi: 1200 })).toBeUndefined();
});

test("a size in centimetres is for print", () => {
  expect(purposeOf({ ...DEFAULT_OUTPUT, unit: "cm" })).toBe("print");
});

test("stored settings are clamped and repaired", () => {
  expect(parseOutput(null)).toEqual(DEFAULT_OUTPUT);
  expect(parseOutput({ unit: "yards", px: 9e9, cm: "5", dpi: 1, marginMm: -3 })).toEqual({
    unit: "px",
    px: 4096,
    cm: 5,
    dpi: 72,
    marginMm: 0,
  });
});

test("a file with too few pixels per module gets a wider image or a higher DPI", () => {
  const coarse = { ...DEFAULT_OUTPUT, unit: "px" as const, px: 128 };
  expect(sharperOutput(coarse, 109)).toEqual({ ...coarse, px: 872 });
  const print = { ...DEFAULT_OUTPUT, unit: "cm" as const, cm: 2, dpi: 72 };
  const sharper = sharperOutput(print, 109);
  expect(pixelSize(sharper ?? print).width / 109).toBeGreaterThanOrEqual(7.9);
  expect(sharperOutput(DEFAULT_OUTPUT, 109)).toBeUndefined();
});
