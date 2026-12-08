import { ModuleKind, type QrCode } from "@quiet-render/encoder";
import { assertPositive } from "../assert";
import type { Design, FontId } from "../design/schema";
import { contourPath, rect } from "../geometry/contour";
import type { FontData } from "../text/font";
import { textOutline } from "../text/text-outline";
import { eyeFramesPath, eyePupilsPath } from "./eyes";
import { frameLayout } from "./frame";
import type { Box, Ir, IrItem } from "./ir";
import { coveredModules, fitContain, logoArea, logoClip } from "./logo-area";
import { modulesPath } from "./modules";
import { resolvePaint } from "./paint";

export type FontSet = Readonly<Partial<Record<FontId, FontData>>>;

export interface LayoutOptions {
  /** Width / height of the logo image, so every output fits it the same way. Default 1. */
  readonly logoAspect?: number;
  /** Glyph data from `@quiet-render/render/fonts`; needed only when `captionFont` names a font. */
  readonly fonts?: FontSet;
}

export class MissingFontError extends Error {
  readonly font: FontId;

  constructor(font: FontId) {
    super(`layout needs the "${font}" glyphs to draw the frame caption`);
    this.name = "MissingFontError";
    this.font = font;
  }
}

const UNIT_BOX: Box = { x: 0, y: 0, width: 29, height: 29 };

/** The font `layout` needs for this design's frame caption, if it draws one. */
export function captionFont(design: Design): FontId | undefined {
  const { style, text, font } = design.frame;
  if (text.trim() === "") return undefined;
  return frameLayout(style, UNIT_BOX).textBox ? font : undefined;
}

/** Modules drawn with the module style: dark, not part of a finder, not cleared for the logo. */
function drawnModules(qr: QrCode, cleared: Uint8Array | undefined): Uint8Array {
  const draw = new Uint8Array(qr.modules.length);
  for (let i = 0; i < draw.length; i++) {
    const kind = qr.kinds[i];
    const styled = kind !== ModuleKind.Finder && kind !== ModuleKind.Separator;
    if (qr.modules[i] === 1 && styled && cleared?.[i] !== 1) draw[i] = 1;
  }
  return draw;
}

export function layout(qr: QrCode, design: Design, options: LayoutOptions = {}): Ir {
  const logoAspect = options.logoAspect ?? 1;
  assertPositive("logoAspect", logoAspect);
  const { size } = qr;
  const q = design.quietZone;
  const symbol: Box = { x: 0, y: 0, width: size, height: size };
  const frame = frameLayout(design.frame.style, {
    x: -q,
    y: -q,
    width: size + 2 * q,
    height: size + 2 * q,
  });
  const logo = design.logo;
  const area = logo ? logoArea(size, logo) : undefined;
  const cleared = area && logo?.clearModules ? coveredModules(size, area) : undefined;

  const items: IrItem[] = [];
  if (design.background.type === "solid") {
    const { x, y, width, height } = frame.viewBox;
    items.push({
      kind: "background",
      d: contourPath([frame.outline ?? rect(x, y, width, height)]),
      paint: design.background,
    });
  }
  const modules = modulesPath(
    qr,
    drawnModules(qr, cleared),
    design.modules.shape,
    design.modules.scale,
  );
  if (modules) {
    items.push({ kind: "modules", d: modules, paint: resolvePaint(design.foreground, symbol) });
  }
  const framePaint = design.eyes.framePaint ?? design.foreground;
  const pupilPaint = design.eyes.pupilPaint ?? framePaint;
  items.push(
    {
      kind: "eye-frames",
      d: eyeFramesPath(size, design.eyes.frame),
      paint: resolvePaint(framePaint, symbol),
    },
    {
      kind: "eye-pupils",
      d: eyePupilsPath(size, design.eyes.frame, design.eyes.pupil),
      paint: resolvePaint(pupilPaint, symbol),
    },
  );
  if (logo && area) {
    items.push({
      kind: "logo",
      assetId: logo.assetId,
      box: fitContain(area.inner, logoAspect),
      clip: contourPath([logoClip(area)]),
    });
  }
  if (frame.d) {
    items.push({ kind: "frame", d: frame.d, paint: { type: "solid", color: design.frame.color } });
  }
  const fontId = captionFont(design);
  let text = "";
  if (fontId && frame.textBox) {
    const font = options.fonts?.[fontId];
    if (!font) throw new MissingFontError(fontId);
    text = textOutline(design.frame.text, font, frame.textBox);
  }
  if (text) {
    items.push({
      kind: "frame-text",
      d: text,
      paint: { type: "solid", color: design.frame.textColor },
    });
  }
  return { viewBox: frame.viewBox, size, items };
}
