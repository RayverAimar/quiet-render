import type {
  EyeFrameShape,
  EyePupilShape,
  FrameStyle,
  LogoShape,
  ModuleShape,
} from "@quiet-render/render";
import type { Translate } from "../../../i18n/catalog";
import type { MessageKey } from "../../../i18n/define";
import { style } from "../messages/style";

type Shape = ModuleShape | EyeFrameShape | EyePupilShape | LogoShape;

export const SHAPE_LABELS: Readonly<Record<Shape, MessageKey>> = {
  square: style.keys.shapeSquare,
  rounded: style.keys.shapeRounded,
  dots: style.keys.shapeDots,
  diamond: style.keys.shapeDiamond,
  vertical: style.keys.shapeVertical,
  horizontal: style.keys.shapeHorizontal,
  connected: style.keys.shapeConnected,
  circle: style.keys.shapeCircle,
  leaf: style.keys.shapeLeaf,
  cut: style.keys.shapeCut,
};

export const FRAME_LABELS: Readonly<Record<FrameStyle, MessageKey>> = {
  none: style.keys.frameNone,
  border: style.keys.frameBorder,
  "rounded-border": style.keys.frameRoundedBorder,
  "banner-bottom": style.keys.frameBannerBottom,
  "banner-top": style.keys.frameBannerTop,
  ticket: style.keys.frameTicket,
};

export function modulesLabel(t: Translate, value: number): string {
  return value === 1 ? t(style.keys.modulesOne) : t(style.keys.modulesUnit, { value });
}
