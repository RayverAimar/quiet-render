import { defaultDesign, PRESETS } from "@quiet-render/render";
import { expect, test } from "vitest";
import {
  cleanName,
  parseDesignFile,
  serializeDesignFile,
  serializeLibraryFile,
} from "./designFile";

const logo = { uri: "data:image/png;base64,iVBORw0KGgo=", aspect: 2 };
const withLogo = {
  ...PRESETS.rounded,
  logo: { assetId: "a", sizeRatio: 0.2, padding: 1, shape: "rounded", clearModules: true },
} as const;
const wifi = {
  type: "wifi",
  draft: { ssid: "Casa", security: "WPA", password: "", hidden: false },
} as const;

function only(text: string) {
  const parsed = parseDesignFile(text);
  if (!parsed.ok) throw new Error(parsed.reason);
  return parsed.designs;
}

test("an exported design reads back the same, logo and content included", () => {
  const file = { name: "Carta", design: withLogo, logo, content: wifi };
  expect(only(serializeDesignFile(file))).toEqual([file]);
});

test("a WiFi password in a design file is cleared when it is read", () => {
  const secret = { ...wifi, draft: { ...wifi.draft, password: "secreto123" } };
  const [file] = only(serializeDesignFile({ name: "x", design: PRESETS.dots, content: secret }));
  expect(file?.content).toEqual(wifi);
});

test("a whole library reads back as every design, skipping the broken ones", () => {
  const text = serializeLibraryFile([
    { name: "A", design: PRESETS.dots },
    { name: "B", design: withLogo, logo, content: wifi },
  ]);
  const broken = JSON.stringify({
    ...JSON.parse(text),
    designs: [...JSON.parse(text).designs, {}],
  });
  const parsed = parseDesignFile(broken);
  expect(parsed).toMatchObject({ ok: true, skipped: 1 });
  expect(parsed.ok && parsed.designs.map((file) => file.name)).toEqual(["A", "B"]);
});

test("a bare design JSON imports without a name", () => {
  expect(only(JSON.stringify(PRESETS.dots))).toEqual([{ name: undefined, design: PRESETS.dots }]);
});

test("a logo that is not a PNG data URI is dropped with the design's logo slot", () => {
  const text = serializeDesignFile({
    name: "x",
    design: withLogo,
    logo: { ...logo, uri: "https://tracker.example/logo.png" },
  });
  expect(only(text)).toEqual([{ name: "x", design: { ...withLogo, logo: null } }]);
});

test.each([
  ["not JSON", "{oops", "unreadable"],
  ["an unknown object", JSON.stringify({ hello: "world" }), "not_design"],
  [
    "a newer file",
    JSON.stringify({ kind: "quiet-render/design", v: 2, design: defaultDesign }),
    "newer",
  ],
  ["an invalid design", JSON.stringify({ ...defaultDesign, quietZone: 999 }), "not_design"],
  ["a list", "[]", "not_design"],
  [
    "an empty library",
    JSON.stringify({ kind: "quiet-render/library", v: 1, designs: [] }),
    "not_design",
  ],
])("%s is refused with its reason", (_name, text, reason) => {
  expect(parseDesignFile(text)).toEqual({ ok: false, reason });
});

test("names are trimmed, collapsed and capped", () => {
  expect(cleanName("  Mi   carta \n")).toBe("Mi carta");
  expect(cleanName("x".repeat(100))).toHaveLength(60);
  expect(cleanName("   ")).toBeUndefined();
  expect(cleanName(42)).toBeUndefined();
});
