import { useEffect, useMemo, useState } from "react";
import type { BatchRow } from "../rows/analyze";
import { type CaptionFonts, hasUnprintable, loadCaptionFonts } from "./fonts/captions";

/** Numbers of the rows whose caption has characters the label font lacks; empty until known. */
export function useUnprintableCaptions(rows: readonly BatchRow[], enabled: boolean): number[] {
  const [fonts, setFonts] = useState<CaptionFonts>();
  useEffect(() => {
    if (!enabled || fonts) return;
    let current = true;
    loadCaptionFonts().then(
      (loaded) => current && setFonts(loaded),
      () => undefined,
    );
    return () => {
      current = false;
    };
  }, [enabled, fonts]);
  return useMemo(
    () =>
      enabled && fonts
        ? rows.filter((row) => hasUnprintable(fonts, row.caption)).map((row) => row.number)
        : [],
    [rows, enabled, fonts],
  );
}
