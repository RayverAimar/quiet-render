import type { FontSet } from "@quiet-render/render";

let fonts: Promise<FontSet> | undefined;

// 180 kB of glyph outlines that only a design with a frame caption needs.
export function loadFonts(): Promise<FontSet> {
  fonts ??= import("@quiet-render/render/fonts").then((module) => module.FONTS);
  return fonts;
}
