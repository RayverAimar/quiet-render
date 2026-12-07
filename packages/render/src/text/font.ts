export interface GlyphData {
  /** Advance width in font units. */
  readonly a: number;
  /** Outline in font units, y up, origin on the baseline. */
  readonly d: string;
}

/** Class-based kerning: `values[leftClass * columns + rightClass]`; class 0 never kerns. */
export interface KerningData {
  readonly left: Readonly<Record<string, number>>;
  readonly right: Readonly<Record<string, number>>;
  readonly columns: number;
  readonly values: readonly number[];
}

export interface FontData {
  readonly unitsPerEm: number;
  readonly capHeight: number;
  readonly glyphs: Readonly<Record<string, GlyphData>>;
  readonly kerning: KerningData;
}

export function kerningOf(font: FontData, left: string, right: string): number {
  const l = font.kerning.left[left];
  const r = font.kerning.right[right];
  if (l === undefined || r === undefined) return 0;
  return font.kerning.values[l * font.kerning.columns + r] ?? 0;
}
