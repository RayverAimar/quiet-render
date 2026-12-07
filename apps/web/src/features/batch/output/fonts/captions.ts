import latinUrl from "@fontsource/instrument-sans/files/instrument-sans-latin-500-normal.woff?url";
import latinExtUrl from "@fontsource/instrument-sans/files/instrument-sans-latin-ext-500-normal.woff?url";
import type { jsPDF } from "jspdf";
import { coverage, woffToSfnt } from "./sfnt";

/** One subset of the caption face, ready for jsPDF; the subsets together cover Latin and Latin Extended. */
export interface CaptionFont {
  readonly name: string;
  /** The TrueType file as a binary string, which is what jsPDF's file system takes. */
  readonly file: string;
  readonly covers: ReadonlySet<number>;
}

export type CaptionFonts = readonly CaptionFont[];

const REPLACEMENT = "?";
const ELLIPSIS = "…";

function binaryString(bytes: Uint8Array): string {
  let text = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return text;
}

export async function captionFont(
  name: string,
  woff: Uint8Array<ArrayBuffer>,
): Promise<CaptionFont> {
  const sfnt = await woffToSfnt(woff);
  return { name, file: binaryString(sfnt), covers: coverage(sfnt) };
}

async function load(name: string, url: string): Promise<CaptionFont> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Font ${name} did not load`);
  return captionFont(name, new Uint8Array(await response.arrayBuffer()));
}

let loading: Promise<CaptionFonts> | undefined;

/** The self-hosted caption face, fetched and converted once per session. */
export function loadCaptionFonts(): Promise<CaptionFonts> {
  loading ??= Promise.all([
    load("caption-latin", latinUrl),
    load("caption-latin-ext", latinExtUrl),
  ]).catch((error: unknown) => {
    loading = undefined;
    throw error;
  });
  return loading;
}

interface Run {
  readonly font: string;
  readonly text: string;
}

function fontFor(fonts: CaptionFonts, char: string): CaptionFont | undefined {
  const code = char.codePointAt(0) ?? 0;
  return fonts.find((font) => font.covers.has(code));
}

/** Whether some character of `text` is in none of the fonts and would print as "?". */
export function hasUnprintable(fonts: CaptionFonts, text: string): boolean {
  return [...text.normalize("NFC")].some((char) => !fontFor(fonts, char));
}

function runs(fonts: CaptionFonts, text: string): Run[] {
  const [fallback] = fonts;
  if (!fallback) return [];
  const result: { font: string; text: string }[] = [];
  for (const char of text) {
    const font = fontFor(fonts, char);
    const piece = font ? char : REPLACEMENT;
    const name = (font ?? fallback).name;
    const last = result.at(-1);
    if (last?.font === name) last.text += piece;
    else result.push({ font: name, text: piece });
  }
  return result;
}

export function registerCaptionFonts(pdf: jsPDF, fonts: CaptionFonts): void {
  for (const font of fonts) {
    pdf.addFileToVFS(`${font.name}.ttf`, font.file);
    pdf.addFont(`${font.name}.ttf`, font.name, "normal");
  }
}

function widthOf(pdf: jsPDF, line: readonly Run[]): number {
  return line.reduce((sum, run) => {
    pdf.setFont(run.font, "normal");
    return sum + pdf.getTextWidth(run.text);
  }, 0);
}

/** One line centred on `centerX`, each character in the subset that has it, cut with "…" to fit. */
export function drawCaption(
  pdf: jsPDF,
  fonts: CaptionFonts,
  text: string,
  centerX: number,
  baseline: number,
  maxWidth: number,
): void {
  const chars = [...text.normalize("NFC").trim()];
  const cut = (n: number): Run[] =>
    runs(
      fonts,
      n === chars.length ? chars.join("") : `${chars.slice(0, n).join("").trimEnd()}${ELLIPSIS}`,
    );
  let line = cut(chars.length);
  if (widthOf(pdf, line) > maxWidth) {
    let fits = 1;
    let over = chars.length;
    while (over - fits > 1) {
      const middle = Math.floor((fits + over) / 2);
      if (widthOf(pdf, cut(middle)) <= maxWidth) fits = middle;
      else over = middle;
    }
    line = cut(fits);
  }
  let x = centerX - widthOf(pdf, line) / 2;
  for (const run of line) {
    pdf.setFont(run.font, "normal");
    pdf.text(run.text, x, baseline);
    x += pdf.getTextWidth(run.text);
  }
}
