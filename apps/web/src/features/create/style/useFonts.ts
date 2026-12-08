import type { FontSet } from "@quiet-render/render";
import { useEffect, useState } from "react";
import { loadFonts } from "../../../engine/fonts";

/** The caption typefaces' glyph data, loaded once `enabled`; `undefined` until it arrives. */
export function useFonts(enabled: boolean): FontSet | undefined {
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
  return fonts;
}
