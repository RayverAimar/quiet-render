import { PRESETS } from "@quiet-render/render";
import { expect, test } from "vitest";
import { lookChange, matchingLook, resetToPreset } from "./presets";

const presets = PRESETS;
const logo = {
  assetId: "logo",
  sizeRatio: 0.18,
  padding: 1,
  shape: "square",
  clearModules: true,
} as const;
const rosa = {
  ...PRESETS.classic,
  foreground: { type: "solid", color: "#5a3a22" },
  frame: { ...PRESETS.classic.frame, style: "banner-bottom", text: "Escanea y conéctate" },
  logo,
  minVersion: 7,
} as const;

test("a look changes the shapes and keeps the person's colours, frame, caption and logo", () => {
  const { design, keptColors, keptFrame } = lookChange(rosa, presets.dots, presets);
  expect(design.modules).toEqual(presets.dots.modules);
  expect([design.eyes.frame, design.eyes.pupil]).toEqual(["circle", "circle"]);
  expect(design.foreground).toEqual(rosa.foreground);
  expect(design.frame).toEqual(rosa.frame);
  expect(design.logo).toEqual(logo);
  expect(design.minVersion).toBe(7);
  expect(keptColors && keptFrame).toBe(true);
});

test("a look's own colours and frame come along while the design still has a template's", () => {
  const { design, keptColors, keptFrame } = lookChange(presets.classic, presets.ticket, presets);
  expect(design.frame).toEqual(presets.ticket.frame);
  expect(design.foreground).toEqual(presets.ticket.foreground);
  expect(keptColors || keptFrame).toBe(false);
});

test("the look is read from the shapes, so undo and opened designs name it right", () => {
  const dotted = lookChange(rosa, presets.dots, presets).design;
  expect(matchingLook(dotted, presets)).toBe("dots");
  expect(matchingLook(rosa, presets, "photocopy")).toBe("photocopy");
  expect(
    matchingLook({ ...rosa, modules: { shape: "diamond", scale: 1 } }, presets),
  ).toBeUndefined();
});

test("reset brings the template back as it comes, logo kept", () => {
  expect(resetToPreset(rosa, presets.classic)).toEqual({ ...presets.classic, logo });
});
