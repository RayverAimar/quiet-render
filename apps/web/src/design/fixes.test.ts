import { contrastRatio, type Fix, parseHex } from "@quiet-render/check";
import { defaultDesign, parseDesign } from "@quiet-render/render";
import { expect, test } from "vitest";
import type { QrInfo } from "../engine/protocol";
import { applyFix, type Editable } from "./fixes";
import { DEFAULT_OUTPUT } from "./output";

function state(design: Partial<typeof defaultDesign> = {}): Editable {
  return { design: { ...defaultDesign, ...design }, output: DEFAULT_OUTPUT };
}

function fixed(start: Editable, fix: Fix, info?: QrInfo): Editable {
  const next = applyFix(start, fix, info);
  expect(parseDesign(next.design)).toEqual({ ok: true, design: next.design });
  return next;
}

test("raising contrast darkens only the paints that fall short", () => {
  const start = state({
    foreground: {
      type: "linear",
      angle: 90,
      stops: [
        { offset: 0, color: "#000000" },
        { offset: 1, color: "#b0b0b0" },
      ],
    },
    eyes: { ...defaultDesign.eyes, framePaint: { type: "solid", color: "#ffcc00" } },
  });
  const { design } = fixed(start, { code: "increase_contrast", params: { minRatio: 4.5 } });
  if (design.foreground.type !== "linear") throw new Error("the paint keeps its type");
  const [first, second] = design.foreground.stops.map((stop) => stop.color);
  expect(first).toBe("#000000");
  expect(contrastRatio(parseHex(second ?? ""), parseHex("#ffffff"))).toBeGreaterThanOrEqual(4.5);
  const frame = design.eyes.framePaint;
  expect(
    frame?.type === "solid" && contrastRatio(parseHex(frame.color), parseHex("#ffffff")),
  ).toBeGreaterThanOrEqual(4.5);
});

test("on a dark background, contrast is raised by lightening", () => {
  const start = state({
    foreground: { type: "solid", color: "#555555" },
    background: { type: "solid", color: "#101010" },
  });
  const { design } = fixed(start, { code: "increase_contrast", params: { minRatio: 7 } });
  const color = design.foreground.type === "solid" ? design.foreground.color : "";
  expect(contrastRatio(parseHex(color), parseHex("#101010"))).toBeGreaterThanOrEqual(7);
});

test("an inverted design swaps to a dark code on a light background", () => {
  const start = state({
    foreground: { type: "solid", color: "#f5f5f5" },
    background: { type: "solid", color: "#102040" },
    eyes: { ...defaultDesign.eyes, pupilPaint: { type: "solid", color: "#ffffff" } },
  });
  const { design } = fixed(start, { code: "disable_inverted", params: {} });
  expect(design.foreground).toEqual({ type: "solid", color: "#102040" });
  expect(design.background).toEqual({ type: "solid", color: "#ffffff" });
  expect(design.eyes.pupilPaint).toBeUndefined();
});

test("the simple fixes set the value the check asked for", () => {
  expect(fixed(state(), { code: "set_ecl_h", params: {} }).design.ecl).toBe("H");
  expect(
    fixed(state({ quietZone: 1 }), { code: "increase_quiet_zone", params: { modules: 4 } }).design
      .quietZone,
  ).toBe(4);
  expect(
    fixed(state({ modules: { shape: "dots", scale: 0.7 } }), {
      code: "increase_module_scale",
      params: { minScale: 0.9 },
    }).design.modules,
  ).toEqual({ shape: "dots", scale: 0.9 });
});

test("shrinking the logo rounds down to the limit, never below the smallest logo", () => {
  const logo = { assetId: "a", sizeRatio: 0.3, padding: 1, shape: "square", clearModules: true };
  const start = state({ logo } as Partial<typeof defaultDesign>);
  const shrink = (maxRatio: number) =>
    fixed(start, { code: "shrink_logo", params: { maxRatio } }).design.logo?.sizeRatio;
  expect(shrink(0.1879)).toBe(0.187);
  expect(shrink(0.01)).toBe(0.05);
  expect(applyFix(state(), { code: "shrink_logo", params: { maxRatio: 0.1 } })).toEqual(state());
});

test("enlarging the print size keeps the unit and accounts for the frame", () => {
  const fix: Fix = { code: "enlarge_print_size", params: { minSideCm: 3 } };
  const inCm = { ...state(), output: { ...state().output, unit: "cm" as const } };
  expect(fixed(inCm, fix).output).toMatchObject({ unit: "cm", cm: 3 });
  const framed = { widthModules: 44, symbolModules: 33 } as QrInfo;
  expect(fixed(inCm, fix, framed).output.cm).toBe(4);
  expect(fixed(state(), fix).output).toMatchObject({ unit: "px", px: 355 });
});
