import type { Translate } from "../../../i18n/catalog";
import type { MessageKey } from "../../../i18n/define";
import type { RadioOption } from "../../../ui";
import { ShapeGlyph } from "./ShapeGlyph";

/** Tiles for a list of shapes: each gets its glyph and its translated name. */
export function shapeOptions<T extends string>(
  t: Translate,
  values: readonly T[],
  glyphs: Readonly<Record<T, string>>,
  labels: Readonly<Record<T, MessageKey>>,
): RadioOption<T>[] {
  return values.map((value) => ({
    value,
    label: t(labels[value]),
    visual: <ShapeGlyph d={glyphs[value]} />,
  }));
}
