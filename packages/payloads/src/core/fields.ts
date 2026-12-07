import { splitUnescaped } from "./content-lines";

// "KEY:value;KEY:value;;" records used by WIFI: (ZXing) and MATMSG: (NTT docomo).

export function escapeFieldValue(value: string): string {
  return value.replace(/[\\;,:"]/g, (c) => `\\${c}`);
}

export function unescapeFieldValue(value: string): string {
  return value.replace(/\\(.)/gs, "$1");
}

export function parseFieldRecord(body: string): Map<string, string> {
  const fields = new Map<string, string>();
  for (const part of splitUnescaped(body, ";")) {
    const colon = part.indexOf(":");
    if (colon <= 0) continue;
    const key = part.slice(0, colon).toUpperCase();
    if (!fields.has(key)) fields.set(key, part.slice(colon + 1));
  }
  return fields;
}
