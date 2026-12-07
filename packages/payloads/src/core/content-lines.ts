import { normalizeNewlines, utf8Length } from "./text";

// Shared by vCard 3.0 (RFC 2426) and iCalendar (RFC 5545): same text escaping, same 75-octet
// folding with CRLF + space.

export function escapeText(value: string): string {
  return normalizeNewlines(
    value.replace(/[\\;,]/g, (c) => `\\${c}`),
    "\\n",
  );
}

export function unescapeText(value: string): string {
  return value.replace(/\\(.)/gs, (_, c: string) => (c === "n" || c === "N" ? "\n" : c));
}

export function splitUnescaped(value: string, separator: string): string[] {
  const parts: string[] = [];
  let current = "";
  for (let i = 0; i < value.length; i++) {
    const ch = value[i] ?? "";
    if (ch === "\\" && i + 1 < value.length) {
      current += ch + value[++i];
    } else if (ch === separator) {
      parts.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  parts.push(current);
  return parts;
}

export function foldLine(line: string): string {
  const parts: string[] = [];
  let current = "";
  let bytes = 0;
  let limit = 75;
  // Iterating code points keeps multi-byte UTF-8 sequences whole across a fold.
  for (const ch of line) {
    const size = utf8Length(ch);
    if (bytes + size > limit) {
      parts.push(current);
      current = "";
      bytes = 0;
      limit = 74;
    }
    current += ch;
    bytes += size;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

export function joinContentLines(lines: readonly string[]): string {
  return `${lines.map(foldLine).join("\r\n")}\r\n`;
}

export interface ContentLine {
  readonly name: string;
  readonly params: ReadonlyMap<string, string[]>;
  readonly value: string;
}

function parseParams(segments: readonly string[]): Map<string, string[]> {
  const params = new Map<string, string[]>();
  for (const segment of segments) {
    const eq = segment.indexOf("=");
    // vCard 2.1 style bare parameters ("TEL;CELL:") are TYPE values.
    const key = eq < 0 ? "TYPE" : segment.slice(0, eq).toUpperCase();
    const raw = eq < 0 ? segment : segment.slice(eq + 1);
    const values = raw.split(",").map((v) => v.replace(/^"|"$/g, "").toUpperCase());
    params.set(key, [...(params.get(key) ?? []), ...values]);
  }
  return params;
}

export function parseContentLines(text: string): ContentLine[] {
  const lines: ContentLine[] = [];
  for (const line of text.replace(/\r?\n[ \t]/g, "").split(/\r?\n/)) {
    let inQuotes = false;
    let colon = -1;
    for (let i = 0; i < line.length; i++) {
      if (line[i] === '"') inQuotes = !inQuotes;
      else if (line[i] === ":" && !inQuotes) {
        colon = i;
        break;
      }
    }
    if (colon < 0) continue;
    const [name = "", ...params] = line.slice(0, colon).split(";");
    lines.push({
      name: name.replace(/^item\d+\./i, "").toUpperCase(),
      params: parseParams(params),
      value: line.slice(colon + 1),
    });
  }
  return lines;
}
