import { defaultDesign, PRESETS } from "@quiet-render/render";
import { expect, test } from "vitest";
import { cleanName, parseDesignFile, serializeDesignFile } from "./designFile";

const logo = { uri: "data:image/png;base64,iVBORw0KGgo=", aspect: 2 };
const withLogo = {
  ...PRESETS.rounded,
  logo: { assetId: "a", sizeRatio: 0.2, padding: 1, shape: "rounded", clearModules: true },
} as const;

test("an exported design reads back the same, logo included", () => {
  const file = { name: "Carta", design: withLogo, logo };
  expect(parseDesignFile(serializeDesignFile(file))).toEqual(file);
});

test("a bare design JSON imports without a name", () => {
  expect(parseDesignFile(JSON.stringify(PRESETS.dots))).toEqual({
    name: undefined,
    design: PRESETS.dots,
  });
});

test("a logo that is not a PNG data URI is dropped with the design's logo slot", () => {
  const text = serializeDesignFile({
    name: "x",
    design: withLogo,
    logo: { ...logo, uri: "https://tracker.example/logo.png" },
  });
  expect(parseDesignFile(text)).toEqual({ name: "x", design: { ...withLogo, logo: null } });
});

test.each([
  ["not JSON", "{oops"],
  ["an unknown object", JSON.stringify({ hello: "world" })],
  ["a newer file", JSON.stringify({ kind: "quiet-render/design", v: 2, design: defaultDesign })],
  ["an invalid design", JSON.stringify({ ...defaultDesign, quietZone: 999 })],
  ["a list", "[]"],
])("%s is refused", (_name, text) => {
  expect(parseDesignFile(text)).toBeUndefined();
});

test("names are trimmed, collapsed and capped", () => {
  expect(cleanName("  Mi   carta \n")).toBe("Mi carta");
  expect(cleanName("x".repeat(100))).toHaveLength(60);
  expect(cleanName("   ")).toBeUndefined();
  expect(cleanName(42)).toBeUndefined();
});
