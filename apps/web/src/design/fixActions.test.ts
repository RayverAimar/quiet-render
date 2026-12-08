import { defaultDesign } from "@quiet-render/render";
import { expect, test } from "vitest";
import type { QrInfo } from "../engine/protocol";
import { translator } from "../i18n/catalog";
import { fixActions } from "./fixActions";
import { DEFAULT_OUTPUT } from "./output";

const t = translator("en");
const info = { widthModules: 33, symbolModules: 33 } as QrInfo;
const enlarge = { code: "enlarge_print_size", params: { minSideCm: 2 } } as const;

test("a bigger print is named in the unit the width is set in", () => {
  const px = {
    design: defaultDesign,
    output: { ...DEFAULT_OUTPUT, unit: "px", dpi: 254 },
  } as const;
  const cm = { design: defaultDesign, output: { ...DEFAULT_OUTPUT, unit: "cm" } } as const;
  expect(fixActions(t, { fixes: [enlarge] }, px, info).map((fix) => fix.label)).toEqual([
    "Enlarge to 200 px",
  ]);
  expect(fixActions(t, { fixes: [enlarge] }, cm, info)[0]?.label).toBe("Enlarge to 2 cm");
});

test("a file too coarse to decode gets a sharper export only with its module count", () => {
  const coarse = { design: defaultDesign, output: { ...DEFAULT_OUTPUT, px: 128 } };
  const wide = { ...info, widthModules: 60 };
  const [sharper] = fixActions(t, { fixes: [], level: "red" }, coarse, wide);
  expect(sharper?.key).toBe("sharper");
  expect(sharper?.recipe(coarse).output.px).toBe(480);
  expect(fixActions(t, { fixes: [], level: "red" }, coarse, undefined)).toEqual([]);
  expect(fixActions(t, { fixes: [], level: "green" }, coarse, wide)).toEqual([]);
});
