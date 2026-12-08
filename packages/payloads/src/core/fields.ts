import { splitUnescaped } from "./content-lines";

// "KEY:value;KEY:value;;" records used by WIFI: (ZXing) and MATMSG: (NTT docomo).

export function escapeFieldValue(value: string): string {
  return value.replace(/[\\;,:"]/g, (c) => `\\${c}`);
}

export function unescapeFieldValue(value: string): string {
  return value.replace(/\\(.)/gs, "$1");
}

export interface FieldSpan {
  readonly value: string;
  /** Offset of the raw value in the record body. */
  readonly at: number;
}

export function parseFieldSpans(body: string): Map<string, FieldSpan> {
  const fields = new Map<string, FieldSpan>();
  let start = 0;
  for (const part of splitUnescaped(body, ";")) {
    const colon = part.indexOf(":");
    const key = part.slice(0, colon).toUpperCase();
    if (colon > 0 && !fields.has(key)) {
      fields.set(key, { value: part.slice(colon + 1), at: start + colon + 1 });
    }
    start += part.length + 1;
  }
  return fields;
}

export function parseFieldRecord(body: string): Map<string, string> {
  return new Map([...parseFieldSpans(body)].map(([key, { value }]) => [key, value]));
}
