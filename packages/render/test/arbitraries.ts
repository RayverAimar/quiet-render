import fc from "fast-check";
import {
  type DesignInput,
  EYE_FRAME_SHAPES,
  EYE_PUPIL_SHAPES,
  FONT_IDS,
  FRAME_STYLES,
  LOGO_SHAPES,
  MIN_MODULE_SCALE,
  MODULE_SHAPES,
  type RgbaImage,
} from "../src/index";

export const SEED = 20261202;

const hex = (min: number, max: number) =>
  fc
    .tuple(fc.integer({ min, max }), fc.integer({ min, max }), fc.integer({ min, max }))
    .map((rgb) => `#${rgb.map((c) => c.toString(16).padStart(2, "0")).join("")}`);

/** Colours a scanner reads as dark on light: the contrast rules belong to the check package. */
export const darkColor = hex(0, 0x50);
export const lightColor = hex(0xd8, 0xff);
/**
 * Eyes much lighter than the modules defeat zxing's block binarizer when modules shrink and
 * blocks align with modules (8 px per module), so eye inks stay near black.
 */
const eyeColor = hex(0, 0x30);

function paintOf(color: fc.Arbitrary<string>) {
  const stops = fc
    .array(fc.tuple(fc.double({ min: 0, max: 1, noNaN: true }), color), {
      minLength: 2,
      maxLength: 4,
    })
    .map((list) =>
      list.map(([offset, stop]) => ({ offset, color: stop })).sort((a, b) => a.offset - b.offset),
    );
  return fc.oneof(
    color.map((solid) => ({ type: "solid" as const, color: solid })),
    fc.record({
      type: fc.constant("linear" as const),
      angle: fc.integer({ min: 0, max: 360 }),
      stops,
    }),
    fc.record({ type: fc.constant("radial" as const), stops }),
  );
}

const darkPaint = paintOf(darkColor);
const eyePaint = paintOf(eyeColor);

export const logoInput = fc.record({
  assetId: fc.constant("logo"),
  sizeRatio: fc.double({ min: 0.05, max: 0.3, noNaN: true }),
  padding: fc.double({ min: 0, max: 2, noNaN: true }),
  shape: fc.constantFrom(...LOGO_SHAPES),
  clearModules: fc.boolean(),
});

export const designInput: fc.Arbitrary<DesignInput> = fc.record({
  v: fc.constant(1 as const),
  quietZone: fc.integer({ min: 4, max: 6 }),
  modules: fc.record({
    shape: fc.constantFrom(...MODULE_SHAPES),
    scale: fc.double({ min: MIN_MODULE_SCALE, max: 1, noNaN: true }),
  }),
  foreground: darkPaint,
  eyes: fc.record(
    {
      frame: fc.constantFrom(...EYE_FRAME_SHAPES),
      pupil: fc.constantFrom(...EYE_PUPIL_SHAPES),
      framePaint: eyePaint,
      pupilPaint: eyePaint,
    },
    { requiredKeys: ["frame", "pupil"] },
  ),
  background: fc.oneof(
    lightColor.map((color) => ({ type: "solid" as const, color })),
    fc.constant({ type: "transparent" as const }),
  ),
  frame: fc.record({
    style: fc.constantFrom(...FRAME_STYLES),
    text: fc.stringMatching(/^[A-Za-z0-9 ¿?¡!ñáéíóú.,-]{0,24}$/),
    font: fc.constantFrom(...FONT_IDS),
    color: fc.oneof(darkColor, lightColor),
    textColor: fc.oneof(darkColor, lightColor),
  }),
});

const pieces = fc.oneof(
  fc.stringMatching(/^[0-9]{1,30}$/),
  fc.stringMatching(/^[A-Z0-9 $%*+\-./:]{1,20}$/),
  fc.stringMatching(/^[a-z0-9.?=&/_-]{1,20}$/),
  fc.constantFrom("https://", "ñ", "á", "¿", "€", "🚀", "WIFI:S:", ";P:"),
);

export const payload = fc
  .array(pieces, { minLength: 1, maxLength: 10 })
  .map((parts) => parts.join(""));

/** A busy, opaque logo: stripes of two colours, the hardest kind for the modules under it. */
export function stripedLogo(width: number, height: number, a: string, b: string): RgbaImage {
  const parse = (color: string) => [1, 3, 5].map((i) => Number.parseInt(color.slice(i, i + 2), 16));
  const [ca, cb] = [parse(a), parse(b)];
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const color = ((x + y) >> 2) % 2 === 0 ? ca : cb;
      data.set([...(color ?? []), 255], (y * width + x) * 4);
    }
  }
  return { data, width, height };
}
