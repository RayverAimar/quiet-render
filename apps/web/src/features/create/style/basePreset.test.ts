import { PRESETS } from "@quiet-render/render";
import { expect, test } from "vitest";
import { baseLook, pickedLook } from "./basePreset";
import { lookChange } from "./presets";

const brown = { type: "solid", color: "#5a3a22" } as const;
const mine = { ...PRESETS.classic, foreground: brown };

test("a look that keeps the person's colours is named as picked, not as the first with its shapes", () => {
  const applied = lookChange(mine, PRESETS["high-contrast"], PRESETS).design;
  const state = baseLook(applied, PRESETS, "high-contrast", pickedLook("high-contrast", applied));
  expect(state).toEqual({
    base: "high-contrast",
    look: "high-contrast",
    custom: false,
    exact: false,
  });
});

test("a picked look turns custom only once something it set is edited", () => {
  const applied = lookChange(mine, PRESETS.rounded, PRESETS).design;
  const picked = pickedLook("rounded", applied);
  expect(baseLook(applied, PRESETS, "rounded", picked).custom).toBe(false);
  const logo = { assetId: "a", sizeRatio: 0.2, padding: 1, shape: "square", clearModules: true };
  expect(baseLook({ ...applied, logo } as typeof applied, PRESETS, "rounded", picked).custom).toBe(
    false,
  );
  const edited = { ...applied, quietZone: applied.quietZone + 1 };
  expect(baseLook(edited, PRESETS, "rounded", picked).custom).toBe(true);
});

test("without a pick, only an exact template is called as it comes", () => {
  expect(baseLook(PRESETS.dots, PRESETS, "classic", undefined).custom).toBe(false);
  expect(baseLook(mine, PRESETS, "classic", undefined).custom).toBe(true);
});
