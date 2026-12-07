import { encodeText } from "@quiet-render/encoder";
import fc from "fast-check";
import * as v from "valibot";
import { describe, expect, test } from "vitest";
import { DesignSchema } from "../src/design/schema";
import { FONTS } from "../src/generated/fonts";
import {
  type Design,
  defaultDesign,
  encodeOptionsFor,
  FRAME_STYLES,
  layout,
  logoBudget,
  maxLogoRatio,
  PRESET_IDS,
  PRESETS,
  rasterize,
} from "../src/index";
import {
  darkColor,
  designInput,
  lightColor,
  logoInput,
  payload,
  SEED,
  stripedLogo,
} from "./arbitraries";
import { decode } from "./zxing";

const utf8 = new TextEncoder();

const PAYLOADS = [
  "https://quiet-render.example/carta?mesa=12",
  "¿Dónde está el niño? Año 2026 ñandú",
  "WIFI:T:WPA;S:Casa Muñoz;P:clave-segura-123;;",
  "31415926535897932384626433832795028841971693993751",
];

describe("every preset decodes", () => {
  for (const id of PRESET_IDS) {
    test.each([1, 2, 4, 7, 10, 15])(`${id} at version %i`, async (version) => {
      const design = PRESETS[id];
      for (const text of PAYLOADS) {
        let qr: ReturnType<typeof encodeText>;
        try {
          qr = encodeText(text, { ...encodeOptionsFor(design), minVersion: version });
        } catch {
          continue;
        }
        if (qr.version !== version) continue;
        const image = rasterize(layout(qr, design, { fonts: FONTS }), { pixelsPerModule: 4 });
        expect(await decode(image), `${text} v${version}`).toEqual(utf8.encode(text));
      }
    });
  }
});

describe("large symbols decode in every frame and quiet zone", () => {
  const text = PAYLOADS[0] as string;
  test.each(
    FRAME_STYLES.flatMap((style) =>
      [20, 40].flatMap((version) => [0, 1, 4].map((q) => [style, version, q] as const)),
    ),
  )("%s at version %i with quiet zone %i", async (style, version, q) => {
    // Below the standard quiet zone only a light frame can stand in for the missing margin.
    const color = q < 4 ? "#ffffff" : "#111827";
    const design: Design = {
      ...defaultDesign,
      quietZone: q,
      frame: { ...defaultDesign.frame, style, color, text: "Scan me", textColor: "#111827" },
    };
    const qr = encodeText(text, { ecl: "M", minVersion: version });
    const image = rasterize(layout(qr, design, { fonts: FONTS }), { pixelsPerModule: 3 });
    expect(await decode(image)).toEqual(utf8.encode(text));
  });
});

function randomScenario(minVersion: fc.Arbitrary<number>, pixelsPerModule: fc.Arbitrary<number>) {
  return fc.record({
    design: designInput,
    text: payload,
    ecl: fc.constantFrom("L" as const, "M" as const, "Q" as const, "H" as const),
    minVersion,
    logo: fc.option(logoInput, { nil: undefined }),
    logoColors: fc.tuple(darkColor, lightColor),
    pixelsPerModule,
  });
}

type Scenario = ReturnType<typeof randomScenario> extends fc.Arbitrary<infer T> ? T : never;

async function rendersAndDecodes({
  design: input,
  text,
  ecl,
  minVersion,
  logo,
  logoColors,
  pixelsPerModule,
}: Scenario) {
  const qr = encodeText(text, { ecl: logo ? "H" : ecl, minVersion });
  let design = v.parse(DesignSchema, input);
  if (logo) {
    const fitted = logoBudget(qr, logo).ok ? logo.sizeRatio : maxLogoRatio(qr, logo);
    if (fitted >= 0.05) design = { ...design, logo: { ...logo, sizeRatio: fitted } };
  }
  const bitmap = stripedLogo(40, 24, ...logoColors);
  const ir = layout(qr, design, { fonts: FONTS, logoAspect: 40 / 24 });
  const image = rasterize(ir, { pixelsPerModule, logoBitmap: bitmap });
  expect(await decode(image)).toEqual(utf8.encode(text));
}

describe("random designs within the logo budget decode", () => {
  test("at the smallest version, from 3 px per module", async () => {
    const scenario = randomScenario(fc.constant(1), fc.integer({ min: 3, max: 8 }));
    await fc.assert(fc.asyncProperty(scenario, rendersAndDecodes), { seed: SEED, numRuns: 400 });
  }, 120_000);

  // Below 5 px per module, low-ink styles on large symbols sit at zxing's limit, not a layout bug.
  test("at versions 9 to 40, from 5 px per module", async () => {
    const scenario = randomScenario(
      fc.integer({ min: 9, max: 40 }),
      fc.integer({ min: 5, max: 8 }),
    );
    await fc.assert(fc.asyncProperty(scenario, rendersAndDecodes), { seed: SEED, numRuns: 100 });
  }, 120_000);
});
