export {
  type BlockBudget,
  DEFAULT_SAFETY,
  type LogoBudget,
  type LogoGeometry,
  logoBudget,
  logoUsage,
  maxLogoRatio,
  quietLogoRatio,
} from "./budget/logo-budget";
export { type LogoRoom, type LogoRoomRequest, makeRoomForLogo } from "./budget/make-room";
export {
  encodeForDesign,
  encodeOptionsFor,
  fallbackEcl,
  type Purpose,
} from "./design/encode-options";
export {
  type DesignIssue,
  defaultDesign,
  type ParseDesignResult,
  parseDesign,
} from "./design/parse";
export { PRESET_IDS, PRESETS, type PresetId } from "./design/presets";
export {
  type Background,
  DESIGN_VERSION,
  type Design,
  type DesignInput,
  EYE_FRAME_SHAPES,
  EYE_PUPIL_SHAPES,
  type EyeFrameShape,
  type EyePupilShape,
  FONT_IDS,
  type FontId,
  FRAME_STYLES,
  type Frame,
  type FrameStyle,
  type GradientStop,
  LOGO_DEFAULTS,
  LOGO_SHAPES,
  type Logo,
  type LogoShape,
  MAX_FRAME_TEXT,
  MAX_LOGO_RATIO,
  MIN_LOGO_RATIO,
  MIN_MODULE_SCALE,
  MODULE_SHAPES,
  type ModuleShape,
  type Paint,
} from "./design/schema";
export type { Box, FillKind, Ir, IrFill, IrItem, IrLogo, IrPaint } from "./layout/ir";
export {
  captionFont,
  type FontSet,
  type LayoutOptions,
  layout,
  MissingFontError,
} from "./layout/layout";
export {
  type CanvasContextLike,
  type CanvasOptions,
  drawToCanvas,
  type GradientLike,
} from "./output/canvas";
export { type SvgOptions, toSvg } from "./output/svg";
export {
  MAX_RASTER_PIXELS,
  type RasterOptions,
  type RgbaImage,
  rasterize,
} from "./raster/rasterize";
export type { FontData } from "./text/font";
export { missingGlyphs, textOutline } from "./text/text-outline";
