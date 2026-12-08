import { type FontId, missingGlyphs } from "@quiet-render/render";
import { useMemo } from "react";
import { useFonts } from "./useFonts";

/** Characters of a caption its typeface lacks; empty until the glyph data loads. */
export function useMissingGlyphs(text: string, font: FontId, enabled: boolean): string[] {
  const fonts = useFonts(enabled);
  return useMemo(() => {
    const data = enabled ? fonts?.[font] : undefined;
    return data ? missingGlyphs(text, data) : [];
  }, [enabled, fonts, font, text]);
}
