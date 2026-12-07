import { PathBuilder } from "../geometry/path-builder";
import { type PathCommand, parsePath } from "../geometry/path-parse";
import type { Box } from "../layout/ir";
import { type FontData, type GlyphData, kerningOf } from "./font";

const FALLBACK = "?";
/** Cap height as a share of the box height. */
const CAP_RATIO = 0.42;
/** Widest the text may run, as a share of the box width, so it never touches the frame. */
const TEXT_WIDTH_RATIO = 0.92;

const parsed = new Map<string, PathCommand[]>();

function glyphCommands(glyph: GlyphData): PathCommand[] {
  let commands = parsed.get(glyph.d);
  if (!commands) {
    commands = parsePath(glyph.d);
    parsed.set(glyph.d, commands);
  }
  return commands;
}

interface PlacedGlyph {
  readonly glyph: GlyphData;
  readonly x: number;
}

/** Characters of `text` the font lacks, each once, in order; `textOutline` draws them as "?". */
export function missingGlyphs(text: string, font: FontData): string[] {
  return [...new Set(text.normalize("NFC"))].filter((char) => !font.glyphs[char]);
}

function place(font: FontData, text: string): { glyphs: PlacedGlyph[]; width: number } {
  const glyphs: PlacedGlyph[] = [];
  let pen = 0;
  let previous: string | undefined;
  for (const raw of text.normalize("NFC")) {
    const char = font.glyphs[raw] ? raw : FALLBACK;
    const glyph = font.glyphs[char];
    if (!glyph) continue;
    if (previous !== undefined) pen += kerningOf(font, previous, char);
    glyphs.push({ glyph, x: pen });
    pen += glyph.a;
    previous = char;
  }
  return { glyphs, width: pen };
}

/** Single-line text as glyph outlines, centred in `box` and shrunk to fit its width. */
export function textOutline(text: string, font: FontData, box: Box): string {
  const { glyphs, width } = place(font, text);
  if (glyphs.length === 0 || width <= 0) return "";
  const byHeight = (box.height * CAP_RATIO) / font.capHeight;
  const byWidth = (box.width * TEXT_WIDTH_RATIO) / width;
  const scale = Math.min(byHeight, byWidth);
  const baseline = box.y + (box.height + font.capHeight * scale) / 2;
  const left = box.x + (box.width - width * scale) / 2;

  const path = new PathBuilder();
  for (const { glyph, x } of glyphs) {
    const tx = (gx: number) => left + (x + gx) * scale;
    const ty = (gy: number) => baseline - gy * scale;
    for (const command of glyphCommands(glyph)) {
      if (command.type === "M") path.moveTo(tx(command.x), ty(command.y));
      else if (command.type === "L") path.lineTo(tx(command.x), ty(command.y));
      else if (command.type === "Q") {
        path.quadTo(tx(command.x1), ty(command.y1), tx(command.x), ty(command.y));
      } else if (command.type === "Z") path.close();
      else throw new SyntaxError("Glyph outlines must not contain arcs");
    }
  }
  return path.toString();
}
