import { checkStatic, THRESHOLDS } from "@quiet-render/check";
import { encodeText } from "@quiet-render/encoder";
import { type Design, defaultDesign, logoUsage, PRESET_IDS, PRESETS } from "@quiet-render/render";
import { expect, test } from "vitest";
import { factsFor } from "./facts";

const qr = encodeText("https://example.com", { ecl: "H" });

test("a plain design maps to black on white with its quiet zone", () => {
  expect(factsFor(defaultDesign, qr)).toEqual({
    foreground: [{ r: 0, g: 0, b: 0 }],
    background: { r: 255, g: 255, b: 255 },
    quietZone: 4,
    moduleScale: 1,
    ecl: "H",
    totalModules: qr.size + 8,
  });
});

test("gradient stops, eye paints, transparency and print size are reported", () => {
  const design: Design = {
    ...defaultDesign,
    foreground: {
      type: "linear",
      angle: 90,
      stops: [
        { offset: 0, color: "#102030" },
        { offset: 1, color: "#a0b0c0" },
      ],
    },
    eyes: { ...defaultDesign.eyes, pupilPaint: { type: "solid", color: "#ff0000" } },
    background: { type: "transparent" },
  };
  const facts = factsFor(design, qr, 30);
  expect(facts.foreground).toEqual([
    { r: 0x10, g: 0x20, b: 0x30 },
    { r: 0xa0, g: 0xb0, b: 0xc0 },
  ]);
  expect(facts.eyes).toEqual([{ r: 255, g: 0, b: 0 }]);
  expect(facts.background).toBeNull();
  expect(facts.printSideMm).toBe(30);
});

test("a logo reports its share of the budget and the largest size that fits", () => {
  const logo = {
    assetId: "brand",
    sizeRatio: 0.3,
    padding: 1,
    shape: "square",
    clearModules: true,
  } as const;
  const { logo: facts } = factsFor({ ...defaultDesign, logo }, qr);
  expect(facts?.sizeRatio).toBe(0.3);
  expect(facts?.usage).toBeGreaterThan(1);
  expect(facts?.maxSizeRatio).toBeLessThan(0.3);
  const small = factsFor({ ...defaultDesign, logo: { ...logo, sizeRatio: 0.1 } }, qr).logo;
  expect(small?.usage).toBeLessThanOrEqual(1);
});

test("the quiet size is the largest one the check no longer flags", () => {
  const logo = {
    assetId: "brand",
    sizeRatio: 0.3,
    padding: 1,
    shape: "square",
    clearModules: true,
  } as const;
  const quiet = factsFor({ ...defaultDesign, logo }, qr).logo?.quietSizeRatio ?? 0;
  expect(quiet).toBeGreaterThan(0);
  expect(logoUsage(qr, { ...logo, sizeRatio: quiet })).toBeLessThan(THRESHOLDS.logoWarning);
  expect(logoUsage(qr, { ...logo, sizeRatio: quiet + 0.001 })).toBeGreaterThanOrEqual(
    THRESHOLDS.logoWarning,
  );
  const fixed = factsFor({ ...defaultDesign, logo: { ...logo, sizeRatio: quiet } }, qr).logo;
  expect(fixed?.quietSizeRatio).toBeUndefined();
});

test.each(PRESET_IDS)("the %s preset yields facts the static check accepts", (id) => {
  expect(() => checkStatic(factsFor(PRESETS[id], qr))).not.toThrow();
});
