import * as v from "valibot";

export const DESIGN_VERSION = 1;

export const MODULE_SHAPES = [
  "square",
  "rounded",
  "dots",
  "diamond",
  "vertical",
  "horizontal",
  "connected",
] as const;
export const EYE_FRAME_SHAPES = ["square", "rounded", "circle", "leaf", "cut"] as const;
export const EYE_PUPIL_SHAPES = ["square", "rounded", "circle", "leaf", "diamond"] as const;
export const LOGO_SHAPES = ["square", "rounded", "circle"] as const;
export const FRAME_STYLES = [
  "none",
  "border",
  "rounded-border",
  "banner-bottom",
  "banner-top",
  "ticket",
] as const;
export const FONT_IDS = [
  "bricolage-grotesque",
  "nunito",
  "jost",
  "oswald",
  "newsreader",
  "libre-baskerville",
  "caveat",
  "dm-mono",
] as const;

export const MIN_MODULE_SCALE = 0.7;
export const MIN_LOGO_RATIO = 0.05;
export const MAX_LOGO_RATIO = 0.4;
export const MAX_FRAME_TEXT = 32;

const Color = v.pipe(v.string(), v.regex(/^#[0-9a-f]{6}$/i), v.toLowerCase());

const Stop = v.object({
  offset: v.pipe(v.number(), v.minValue(0), v.maxValue(1)),
  color: Color,
});

const Stops = v.pipe(
  v.array(Stop),
  v.minLength(2),
  v.maxLength(4),
  v.check(
    (stops) => stops.every((stop, i) => i === 0 || (stops[i - 1]?.offset ?? 0) <= stop.offset),
    "Stop offsets must be in ascending order",
  ),
);

const PaintSchema = v.variant("type", [
  v.object({ type: v.literal("solid"), color: Color }),
  v.object({
    type: v.literal("linear"),
    angle: v.pipe(v.number(), v.minValue(0), v.maxValue(360)),
    stops: Stops,
  }),
  v.object({ type: v.literal("radial"), stops: Stops }),
]);

const BackgroundSchema = v.variant("type", [
  v.object({ type: v.literal("solid"), color: Color }),
  v.object({ type: v.literal("transparent") }),
]);

/** Logo geometry when a design has no logo yet or leaves these out. */
export const LOGO_DEFAULTS = { padding: 1, shape: "square" } as const;

const LogoSchema = v.object({
  assetId: v.pipe(v.string(), v.minLength(1), v.maxLength(128)),
  sizeRatio: v.pipe(v.number(), v.minValue(MIN_LOGO_RATIO), v.maxValue(MAX_LOGO_RATIO)),
  padding: v.optional(v.pipe(v.number(), v.minValue(0), v.maxValue(4)), LOGO_DEFAULTS.padding),
  shape: v.optional(v.picklist(LOGO_SHAPES), LOGO_DEFAULTS.shape),
  clearModules: v.optional(v.boolean(), true),
});

const BLACK = { type: "solid", color: "#000000" } as const;
const WHITE = { type: "solid", color: "#ffffff" } as const;

export const DesignSchema = v.object({
  v: v.literal(DESIGN_VERSION),
  ecl: v.optional(v.picklist(["auto", "L", "M", "Q", "H"]), "auto"),
  minVersion: v.optional(v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(40)), 1),
  mask: v.optional(v.picklist(["auto", 0, 1, 2, 3, 4, 5, 6, 7]), "auto"),
  quietZone: v.optional(v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(16)), 4),
  modules: v.optional(
    v.object({
      shape: v.optional(v.picklist(MODULE_SHAPES), "square"),
      scale: v.optional(v.pipe(v.number(), v.minValue(MIN_MODULE_SCALE), v.maxValue(1)), 1),
    }),
    {},
  ),
  foreground: v.optional(PaintSchema, BLACK),
  eyes: v.optional(
    v.object({
      frame: v.optional(v.picklist(EYE_FRAME_SHAPES), "square"),
      pupil: v.optional(v.picklist(EYE_PUPIL_SHAPES), "square"),
      framePaint: v.exactOptional(PaintSchema),
      pupilPaint: v.exactOptional(PaintSchema),
    }),
    {},
  ),
  background: v.optional(BackgroundSchema, WHITE),
  logo: v.optional(v.nullable(LogoSchema), null),
  frame: v.optional(
    v.object({
      style: v.optional(v.picklist(FRAME_STYLES), "none"),
      text: v.optional(
        v.pipe(v.string(), v.trim(), v.normalize("NFC"), v.maxLength(MAX_FRAME_TEXT)),
        "",
      ),
      font: v.optional(v.picklist(FONT_IDS), "bricolage-grotesque"),
      color: v.optional(Color, "#000000"),
      textColor: v.optional(Color, "#ffffff"),
    }),
    {},
  ),
});

export type Design = v.InferOutput<typeof DesignSchema>;
export type DesignInput = v.InferInput<typeof DesignSchema>;
export type Paint = v.InferOutput<typeof PaintSchema>;
export type GradientStop = Extract<Paint, { type: "linear" }>["stops"][number];
export type Background = Design["background"];
export type Logo = NonNullable<Design["logo"]>;
export type Frame = Design["frame"];
export type ModuleShape = (typeof MODULE_SHAPES)[number];
export type EyeFrameShape = (typeof EYE_FRAME_SHAPES)[number];
export type EyePupilShape = (typeof EYE_PUPIL_SHAPES)[number];
export type LogoShape = (typeof LOGO_SHAPES)[number];
export type FrameStyle = (typeof FRAME_STYLES)[number];
export type FontId = (typeof FONT_IDS)[number];
