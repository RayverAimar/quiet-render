import { defaultDesign, PRESETS } from "@quiet-render/render";
import { expect, test } from "vitest";
import { changedParts } from "./parts";

test("a template applied as it comes has no changed parts", () => {
  expect([...changedParts(PRESETS.dots, PRESETS.dots)]).toEqual([]);
});

test("each edit marks only the part it belongs to", () => {
  const base = defaultDesign;
  const edited = {
    ...base,
    foreground: { type: "solid", color: "#1d6a64" },
    eyes: { ...base.eyes, frame: "circle" },
    quietZone: 6,
  } as const;
  expect([...changedParts(edited, base)]).toEqual(["color", "eyes", "advanced"]);
});

test("own eye colours count as a colour change, not a shape change", () => {
  const base = defaultDesign;
  const paint = { type: "solid", color: "#ff0000" } as const;
  const edited = { ...base, eyes: { ...base.eyes, framePaint: paint, pupilPaint: paint } };
  expect([...changedParts(edited, base)]).toEqual(["color"]);
});

test("adding a logo is not a departure from the template", () => {
  const base = defaultDesign;
  const logo = { assetId: "a", sizeRatio: 0.2, padding: 1, shape: "square", clearModules: true };
  expect([...changedParts({ ...base, logo } as typeof base, base)]).toEqual([]);
});

test("the larger version a logo needs is not an advanced change", () => {
  const base = defaultDesign;
  const logo = { assetId: "a", sizeRatio: 0.2, padding: 1, shape: "square", clearModules: true };
  const grown = { ...base, logo, minVersion: 6 } as typeof base;
  expect([...changedParts(grown, base)]).toEqual([]);
  expect([...changedParts({ ...base, minVersion: 6 }, base)]).toEqual(["advanced"]);
});
