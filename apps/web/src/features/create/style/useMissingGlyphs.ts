import { type FontId, type FontSet, missingGlyphs } from "@quiet-render/render";
import { useEffect, useMemo, useState } from "react";
import { loadFonts } from "../../../engine/fonts";

/** Characters of a caption its typeface lacks; empty until the glyph data loads. */
export function useMissingGlyphs(text: string, font: FontId, enabled: boolean): string[] {
  const [fonts, setFonts] = useState<FontSet>();
  useEffect(() => {
    if (!enabled || fonts) return;
    let current = true;
    loadFonts().then(
      (loaded) => current && setFonts(loaded),
      () => undefined,
    );
    return () => {
      current = false;
    };
  }, [enabled, fonts]);
  return useMemo(() => {
    const data = enabled ? fonts?.[font] : undefined;
    return data ? missingGlyphs(text, data) : [];
  }, [enabled, fonts, font, text]);
}
