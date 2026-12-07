import { type Issue, issue, type Warning, warning } from "./codes";

export interface Findings {
  issues: Issue[];
  warnings: Warning[];
}

type InvisibleKind = "control" | "newline" | "bidi_control" | "bidi_mark" | "invisible";

const PICTOGRAPHIC = /^(?:\p{Extended_Pictographic}|\u{FE0F}|[\u{1F3FB}-\u{1F3FF}])$/u;
// Joiners are part of normal spelling in these scripts, so they are not hiding anything.
const JOINING_SCRIPT =
  /[\p{M}\p{Script=Arabic}\p{Script=Syriac}\p{Script=Devanagari}\p{Script=Bengali}\p{Script=Gurmukhi}\p{Script=Gujarati}\p{Script=Oriya}\p{Script=Tamil}\p{Script=Telugu}\p{Script=Kannada}\p{Script=Malayalam}\p{Script=Sinhala}]/u;

const INVISIBLE = new Set([
  0x00ad, 0x034f, 0x115f, 0x1160, 0x17b4, 0x17b5, 0x180e, 0x200b, 0x2060, 0x2061, 0x2062, 0x2063,
  0x2064, 0x3164, 0xfeff, 0xffa0,
]);

function isBlackFlagTagSequence(chars: readonly string[], index: number): boolean {
  for (let i = index - 1; i >= 0; i--) {
    const cp = chars[i]?.codePointAt(0) ?? 0;
    if (cp === 0x1f3f4) return true;
    if (cp < 0xe0020 || cp > 0xe007f) return false;
  }
  return false;
}

function classify(chars: readonly string[], index: number): InvisibleKind | null {
  const cp = chars[index]?.codePointAt(0) ?? 0;
  if (cp === 0x0a || cp === 0x0d || cp === 0x2028 || cp === 0x2029) return "newline";
  if (cp < 0x20 || (cp >= 0x7f && cp <= 0x9f)) return cp === 0x09 ? "newline" : "control";
  if ((cp >= 0x202a && cp <= 0x202e) || (cp >= 0x2066 && cp <= 0x2069)) return "bidi_control";
  if (cp === 0x200e || cp === 0x200f || cp === 0x061c) return "bidi_mark";
  if (INVISIBLE.has(cp)) return "invisible";
  if (cp === 0x200c || cp === 0x200d) {
    const prev = chars[index - 1] ?? "";
    const next = chars[index + 1] ?? "";
    if (JOINING_SCRIPT.test(prev)) return null;
    if (cp === 0x200d && PICTOGRAPHIC.test(prev) && PICTOGRAPHIC.test(next)) return null;
    return "invisible";
  }
  if (cp >= 0xe0000 && cp <= 0xe007f) {
    return isBlackFlagTagSequence(chars, index) ? null : "invisible";
  }
  return null;
}

export function findInvisible(value: string): Map<InvisibleKind, number> {
  const chars = Array.from(value);
  const found = new Map<InvisibleKind, number>();
  chars.forEach((_, index) => {
    const kind = classify(chars, index);
    if (kind && !found.has(kind)) found.set(kind, chars[index]?.codePointAt(0) ?? 0);
  });
  return found;
}

function codePointLabel(cp: number): string {
  return `U+${cp.toString(16).toUpperCase().padStart(4, "0")}`;
}

export function checkText(field: string, value: string, multiline: boolean): Findings {
  const issues: Issue[] = [];
  const warnings: Warning[] = [];
  for (const [kind, cp] of findInvisible(value)) {
    const params = { codePoint: codePointLabel(cp) };
    switch (kind) {
      case "newline":
        if (!multiline) {
          issues.push(
            cp === 0x09
              ? issue(field, "text.control_character", params)
              : issue(field, "text.newline_not_allowed"),
          );
        }
        break;
      case "control":
        issues.push(issue(field, "text.control_character", params));
        break;
      case "bidi_control":
        issues.push(issue(field, "text.bidi_control", params));
        break;
      case "bidi_mark":
        warnings.push(warning(field, "text.bidi_mark", params));
        break;
      case "invisible":
        warnings.push(warning(field, "text.invisible_character", params));
        break;
    }
  }
  return { issues, warnings };
}

export function merge(target: Findings, source: Findings): void {
  target.issues.push(...source.issues);
  target.warnings.push(...source.warnings);
}

export function utf8Length(value: string): number {
  let bytes = 0;
  for (const ch of value) {
    const cp = ch.codePointAt(0) ?? 0;
    bytes += cp < 0x80 ? 1 : cp < 0x800 ? 2 : cp < 0x10000 ? 3 : 4;
  }
  return bytes;
}

export function normalizeNewlines(value: string, newline: string): string {
  return value.replace(/\r\n|\r|\n/g, newline);
}
