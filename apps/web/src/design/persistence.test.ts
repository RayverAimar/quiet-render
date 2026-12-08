import { defaultDesign, PRESETS } from "@quiet-render/render";
import { expect, test } from "vitest";
import { DEFAULT_OUTPUT } from "./output";
import { restoreEditor, serializeEditor } from "./persistence";

const PNG = "data:image/png;base64,iVBORw0KGgo=";
const withLogo = {
  ...PRESETS.dots,
  logo: { assetId: "logo-1", sizeRatio: 0.2, padding: 1, shape: "circle", clearModules: true },
} as const;

test("a design and its logo survive a round trip", () => {
  const state = { design: withLogo, output: { ...DEFAULT_OUTPUT, unit: "cm" as const } };
  const asset = { uri: PNG, aspect: 2, palette: ["#102030"] };
  const restored = restoreEditor(JSON.parse(serializeEditor(state, asset)));
  expect(restored.state).toEqual(state);
  expect(restored.logo).toEqual({ id: "logo-1", asset });
});

test("nothing stored, or garbage, gives the default design", () => {
  for (const stored of [undefined, null, "x", { design: { v: 99 } }]) {
    expect(restoreEditor(stored).state).toEqual({ design: defaultDesign, output: DEFAULT_OUTPUT });
  }
});

test("a logo without a usable image is dropped from the design", () => {
  for (const logo of [
    undefined,
    { uri: "data:image/svg+xml;base64,AAAA", aspect: 1 },
    { uri: PNG, aspect: 0 },
  ]) {
    const restored = restoreEditor({ design: withLogo, logo });
    expect(restored.state.design.logo).toBeNull();
    expect(restored.logo).toBeUndefined();
  }
});

test("a logo too large for storage is left out, with the design still valid", () => {
  const asset = { uri: `data:image/png;base64,${"A".repeat(1_600_000)}`, aspect: 1, palette: [] };
  const stored = JSON.parse(serializeEditor({ design: withLogo, output: DEFAULT_OUTPUT }, asset));
  expect(stored.logo).toBeUndefined();
  expect(stored.design.logo).toBeNull();
});

test("the stored design never holds content", () => {
  const stored = serializeEditor({ design: defaultDesign, output: DEFAULT_OUTPUT }, undefined);
  expect(Object.keys(JSON.parse(stored))).toEqual(["design", "output"]);
});
