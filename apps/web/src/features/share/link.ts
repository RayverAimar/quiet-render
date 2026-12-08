import { deflate, fromBase64Url, inflate, TooLargeError, toBase64Url } from "./compression";
import { SHARE_PREFIX } from "./landing";
import { parseShared, type SharedDesign, serializeShared } from "./shared";

// A design with content and a 4 KB logo stays far below both.
export const MAX_FRAGMENT_CHARS = 16_000;
/** Some chat and mail apps cut links longer than this. */
const LONG_LINK_CHARS = 5000;
const MAX_JSON_BYTES = 64 * 1024;

export type ReadLinkResult =
  | { readonly ok: true; readonly shared: SharedDesign }
  | { readonly ok: false; readonly reason: "too_large" | "malformed" | "invalid" };

export async function encodeShared(shared: SharedDesign): Promise<string> {
  return toBase64Url(await deflate(new TextEncoder().encode(serializeShared(shared))));
}

export async function decodeShared(fragment: string): Promise<ReadLinkResult> {
  if (fragment.length > MAX_FRAGMENT_CHARS) return { ok: false, reason: "too_large" };
  const bytes = fromBase64Url(fragment);
  if (!bytes || bytes.length === 0) return { ok: false, reason: "malformed" };
  let json: unknown;
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(
      await inflate(bytes, MAX_JSON_BYTES),
    );
    json = JSON.parse(text);
  } catch (error) {
    return { ok: false, reason: error instanceof TooLargeError ? "too_large" : "malformed" };
  }
  const shared = parseShared(json);
  return shared ? { ok: true, shared } : { ok: false, reason: "invalid" };
}

export function shareUrl(encoded: string, base: string = location.href): string {
  const url = new URL(base);
  url.hash = "";
  return `${url.href}${SHARE_PREFIX}${encoded}`;
}

export function isLongLink(link: string): boolean {
  return link.length >= LONG_LINK_CHARS;
}
