import { describe, expect, test } from "vitest";
import { type Migration, migrateDesign } from "../src/design/migrate";
import {
  DESIGN_VERSION,
  defaultDesign,
  encodeForDesign,
  encodeOptionsFor,
  PRESET_IDS,
  PRESETS,
  parseDesign,
} from "../src/index";

describe("parseDesign", () => {
  test("fills every default from a bare version", () => {
    const result = parseDesign({ v: 1 });
    expect(result).toEqual({ ok: true, design: defaultDesign });
    expect(defaultDesign).toMatchObject({
      ecl: "auto",
      minVersion: 1,
      mask: "auto",
      quietZone: 4,
      modules: { shape: "square", scale: 1 },
      foreground: { type: "solid", color: "#000000" },
      eyes: { frame: "square", pupil: "square" },
      background: { type: "solid", color: "#ffffff" },
      logo: null,
      frame: { style: "none", text: "" },
    });
  });

  test("fills defaults inside partial nested objects", () => {
    const result = parseDesign({ v: 1, modules: { shape: "dots" }, eyes: { pupil: "diamond" } });
    expect(result.ok && result.design.modules).toEqual({ shape: "dots", scale: 1 });
    expect(result.ok && result.design.eyes).toEqual({ frame: "square", pupil: "diamond" });
  });

  test("normalizes colours and caption text", () => {
    const result = parseDesign({
      v: 1,
      foreground: { type: "solid", color: "#AABBCC" },
      frame: { style: "banner-bottom", text: "  Escane\u0301ame  " },
    });
    expect(result.ok && result.design.foreground).toEqual({ type: "solid", color: "#aabbcc" });
    expect(result.ok && result.design.frame.text).toBe("Escan\u00e9ame");
  });

  test("keeps a logo and its defaults", () => {
    const result = parseDesign({ v: 1, logo: { assetId: "logo-1", sizeRatio: 0.2 } });
    expect(result.ok && result.design.logo).toEqual({
      assetId: "logo-1",
      sizeRatio: 0.2,
      padding: 1,
      shape: "square",
      clearModules: true,
    });
  });

  test("drops unknown keys, so content can never ride along in a design", () => {
    const result = parseDesign({ v: 1, content: "WIFI:S:home;P:secret;;" });
    expect(result.ok && "content" in result.design).toBe(false);
  });

  test.each([
    [
      "a colour that is not hex",
      { foreground: { type: "solid", color: "red" } },
      "foreground.color",
    ],
    [
      "one gradient stop",
      { foreground: { type: "linear", angle: 0, stops: [{ offset: 0, color: "#000000" }] } },
      "foreground.stops",
    ],
    [
      "five gradient stops",
      {
        foreground: {
          type: "radial",
          stops: Array.from({ length: 5 }, (_, i) => ({ offset: i / 4, color: "#000000" })),
        },
      },
      "foreground.stops",
    ],
    [
      "unordered stops",
      {
        foreground: {
          type: "radial",
          stops: [
            { offset: 1, color: "#000000" },
            { offset: 0, color: "#111111" },
          ],
        },
      },
      "foreground.stops",
    ],
    ["a scale below the floor", { modules: { scale: 0.5 } }, "modules.scale"],
    ["an unknown module shape", { modules: { shape: "hearts" } }, "modules.shape"],
    ["mask 8", { mask: 8 }, "mask"],
    ["version 41", { minVersion: 41 }, "minVersion"],
    ["a huge logo", { logo: { assetId: "a", sizeRatio: 0.6 } }, "logo.sizeRatio"],
    ["a long caption", { frame: { text: "x".repeat(40) } }, "frame.text"],
    ["an unknown font", { frame: { font: "comic-sans" } }, "frame.font"],
  ])("rejects %s", (_, patch, path) => {
    const result = parseDesign({ v: 1, ...patch });
    expect(result.ok).toBe(false);
    expect(!result.ok && result.issues.map((issue) => issue.path)).toContain(path);
  });

  test.each([
    [null, "A design must be a JSON object"],
    [[], "A design must be a JSON object"],
    [{}, "Unknown design version"],
    [{ v: 0 }, "Unknown design version"],
    [{ v: "1" }, "Unknown design version"],
    [{ v: DESIGN_VERSION + 1 }, "This design was made by a newer version of the app"],
  ])("rejects %j by its version", (input, message) => {
    expect(parseDesign(input)).toEqual({ ok: false, issues: [{ path: "v", message }] });
  });
});

describe("migrateDesign", () => {
  const migrations: Migration[] = [
    ({ fg, ...rest }) => ({ ...rest, foreground: fg }),
    ({ quiet, ...rest }) => ({ ...rest, quietZone: quiet }),
  ];

  test("runs each step from the stored version to the latest", () => {
    expect(migrateDesign({ v: 1, fg: "x", quiet: 2 }, migrations, 3)).toEqual({
      ok: true,
      design: { v: 3, foreground: "x", quietZone: 2 },
    });
    expect(migrateDesign({ v: 2, quiet: 2 }, migrations, 3)).toEqual({
      ok: true,
      design: { v: 3, quietZone: 2 },
    });
  });

  test("leaves a current design untouched", () => {
    const design = { v: 3, quietZone: 2 };
    expect(migrateDesign(design, migrations, 3)).toEqual({ ok: true, design });
  });

  test("fails when a step is missing", () => {
    expect(migrateDesign({ v: 1 }, [], 2)).toEqual({ ok: false, reason: "unknown-version" });
  });
});

describe("presets", () => {
  test.each(PRESET_IDS)("%s survives a JSON round trip", (id) => {
    const json = JSON.parse(JSON.stringify(PRESETS[id]));
    expect(parseDesign(json)).toEqual({ ok: true, design: PRESETS[id] });
  });

  test("are distinct", () => {
    const unique = new Set(PRESET_IDS.map((id) => JSON.stringify(PRESETS[id])));
    expect(unique.size).toBe(PRESET_IDS.length);
  });

  test("print uses H and a wide quiet zone", () => {
    expect(PRESETS.print.ecl).toBe("H");
    expect(PRESETS.print.quietZone).toBeGreaterThanOrEqual(8);
  });
});

describe("encodeOptionsFor", () => {
  test("auto picks H with a logo, Q for print and M for screen", () => {
    const logo = {
      assetId: "a",
      sizeRatio: 0.2,
      padding: 1,
      shape: "square",
      clearModules: true,
    } as const;
    const withLogo = { ...defaultDesign, logo };
    expect(encodeOptionsFor(withLogo).ecl).toBe("H");
    expect(encodeOptionsFor(defaultDesign, "print").ecl).toBe("Q");
    expect(encodeOptionsFor(defaultDesign)).toEqual({
      ecl: "M",
      minVersion: 1,
      mask: "auto",
      boostEcl: true,
    });
  });

  test("an explicit level is kept exactly", () => {
    const design = { ...defaultDesign, ecl: "L" as const, minVersion: 5, mask: 3 as const };
    expect(encodeOptionsFor(design, "print")).toEqual({
      ecl: "L",
      minVersion: 5,
      mask: 3,
      boostEcl: false,
    });
  });
});

describe("encodeForDesign", () => {
  const long = "x".repeat(2500);

  test("auto drops to L when the content only fits there", () => {
    expect(encodeForDesign(long, defaultDesign, "print").ecl).toBe("L");
  });

  test("auto keeps its own level when the content fits", () => {
    expect(encodeForDesign("https://example.com", defaultDesign, "print").ecl).not.toBe("L");
  });

  test("an explicit level never falls back", () => {
    expect(() => encodeForDesign(long, { ...defaultDesign, ecl: "Q" })).toThrow();
  });
});
