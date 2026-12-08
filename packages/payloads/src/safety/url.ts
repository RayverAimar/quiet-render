import { type Warning, warning } from "../core/codes";
import { findInvisible } from "../core/text";
import {
  BRANDS,
  type Brand,
  CONFUSABLE_TO_LATIN,
  MULTI_LABEL_SUFFIXES,
  SUSPICIOUS_TLDS,
  URL_SHORTENERS,
} from "./lists";
import { toUnicodeLabel } from "./punycode";

export interface UrlAnalysis {
  readonly normalized: string | null;
  readonly findings: Warning[];
}

export const LONG_URL_LENGTH = 256;

const FIELD = "url";
const DANGEROUS_SCHEMES = new Set(["javascript", "data", "file", "vbscript", "intent"]);
const SCHEME = /^[a-z][a-z0-9+.-]*:/i;
const HOST_AND_PORT = /^[^:/?#\s]+:\d{1,5}(?:[/?#]|$)/;
// The path may hold spaces, as people paste them; the URL parser percent-encodes them.
const BARE_HOST =
  /^(?:[\p{L}\p{N}](?:[\p{L}\p{N}-]*[\p{L}\p{N}])?\.)+\p{L}{2,63}\.?(?::\d{1,5})?(?:[/?#].*)?$/su;
const BARE_IPV4 = /^\d{1,3}(?:\.\d{1,3}){3}(?::\d{1,5})?(?:[/?#].*)?$/s;
const BARE_LOCALHOST = /^localhost(?::\d{1,5})?(?:[/?#].*)?$/is;
const PRIVATE_IPV4 = [
  /^10\./,
  /^127\./,
  /^192\.168\./,
  /^169\.254\./,
  /^172\.(?:1[6-9]|2\d|3[01])\./,
  /^0\.0\.0\.0$/,
];
const PRIVATE_IPV6 = /^\[(?:::1?|f[cd][0-9a-f]*:.*|fe[89ab][0-9a-f]*:.*)\]$/i;
const LOCAL_SUFFIXES = [".local", ".lan", ".internal", ".home.arpa", ".localhost"];
// Browsers read `\` before the path as `/`, other URL parsers as part of the user name, so
// `https://paypal.com\@evil.com` opens a different site depending on the phone.
const BACKSLASH_AUTHORITY = /^[a-z][a-z0-9+.-]*:[/\\]*[^/?#]*\\/i;
const RAW_SAFE = /^[\x21-\x5b\x5d-\x7e]*$/;
const AUTHORITY = /^([a-z][a-z0-9+.-]*:)(\/\/(?:[^/?#@]*@)?)?([^/?#]*)/i;
// Phones turn these into tappable links inside contacts, events, messages and plain text.
const URL_IN_TEXT = /\b(?:https?:\/\/|www\.)[^\s<>"'`]+/giu;
const TRAILING_PUNCTUATION = /[.,;:!?)\]}'"»]+$/u;

const SCRIPTS = [
  "Latin",
  "Greek",
  "Cyrillic",
  "Armenian",
  "Hebrew",
  "Arabic",
  "Georgian",
  "Cherokee",
  "Thai",
  "Devanagari",
  "Han",
  "Hiragana",
  "Katakana",
  "Hangul",
  "Bopomofo",
].map((name) => ({ name, pattern: new RegExp(`\\p{Script=${name}}`, "u") }));
const NEUTRAL = /[\p{Script=Common}\p{Script=Inherited}]/u;
// CJK writing legitimately mixes these with Latin (same exceptions as Chrome's IDN policy).
const ALLOWED_MIXES = [
  ["Latin", "Han", "Hiragana", "Katakana"],
  ["Latin", "Han", "Bopomofo"],
  ["Latin", "Han", "Hangul"],
];

export function hasScheme(value: string): boolean {
  return SCHEME.test(value) && !HOST_AND_PORT.test(value);
}

function scriptsOf(label: string): Set<string> {
  const scripts = new Set<string>();
  for (const ch of label) {
    if (NEUTRAL.test(ch)) continue;
    scripts.add(SCRIPTS.find((s) => s.pattern.test(ch))?.name ?? "Other");
  }
  return scripts;
}

function isMixedScript(label: string): boolean {
  const scripts = [...scriptsOf(label)];
  return scripts.length > 1 && !ALLOWED_MIXES.some((mix) => scripts.every((s) => mix.includes(s)));
}

function toLatinLookalike(value: string): string {
  return Array.from(value, (ch) => CONFUSABLE_TO_LATIN[ch] ?? ch).join("");
}

function skeleton(value: string): string {
  return toLatinLookalike(value.toLowerCase())
    .replace(/[1il|]/g, "l")
    .replace(/0/g, "o")
    .replace(/3/g, "e")
    .replace(/4/g, "a")
    .replace(/5/g, "s")
    .replace(/rn/g, "m")
    .replace(/vv/g, "w");
}

function editDistance(a: string, b: string): number {
  const rows = a.length + 1;
  const cols = b.length + 1;
  const d: number[] = Array.from({ length: rows * cols }, (_, k) =>
    k < cols ? k : k % cols === 0 ? k / cols : 0,
  );
  const at = (i: number, j: number): number => d[i * cols + j] ?? 0;
  for (let i = 1; i < rows; i++) {
    for (let j = 1; j < cols; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let best = Math.min(at(i - 1, j) + 1, at(i, j - 1) + 1, at(i - 1, j - 1) + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        best = Math.min(best, at(i - 2, j - 2) + 1);
      }
      d[i * cols + j] = best;
    }
  }
  return at(a.length, b.length);
}

function suffixLength(labels: readonly string[]): number {
  return labels.length > 2 && MULTI_LABEL_SUFFIXES.has(labels.slice(-2).join(".")) ? 2 : 1;
}

export function registrableDomain(host: string): string {
  const labels = host.replace(/\.$/, "").toLowerCase().split(".");
  return labels.slice(-(suffixLength(labels) + 1)).join(".");
}

interface BrandToken {
  readonly token: string;
  readonly skeleton: string;
  /** Edit distance that still counts as a lookalike; -1 matches only the exact skeleton. */
  readonly distance: number;
}

// Short brand names ("bcp", "yape") collide with ordinary words at distance 1, so they only
// match exactly or through homoglyphs; longer names also match by edit distance or containment.
const BRAND_TOKENS: ReadonlyMap<Brand, readonly BrandToken[]> = new Map(
  BRANDS.map((brand) => [
    brand,
    brand.tokens.map((token) => ({
      token,
      skeleton: skeleton(token),
      distance: token.length < 6 ? -1 : token.length >= 9 ? 2 : 1,
    })),
  ]),
);

function resembles(tokenSkeleton: string, brand: BrandToken): boolean {
  if (tokenSkeleton === brand.skeleton) return true;
  if (brand.distance < 0) return false;
  if (tokenSkeleton.includes(brand.skeleton)) return true;
  return (
    Math.abs(tokenSkeleton.length - brand.skeleton.length) <= brand.distance &&
    editDistance(tokenSkeleton, brand.skeleton) <= brand.distance
  );
}

function brandFinding(brand: Brand, host: string, labels: readonly string[]): Warning | null {
  if (brand.domains.some((d) => host === d || host.endsWith(`.${d}`))) return null;
  const owned = labels.slice(0, -suffixLength(labels));
  const registrableLabel = owned[owned.length - 1] ?? "";
  if (brand.tokens.includes(registrableLabel)) {
    return warning(FIELD, "url.brand_unofficial_domain", { brand: brand.name });
  }
  const skeletons = owned
    .flatMap((label) => [label.replace(/-/g, ""), ...label.split("-")])
    .filter((token) => token !== "")
    .map(skeleton);
  const brandTokens = BRAND_TOKENS.get(brand) ?? [];
  const lookalike = skeletons.some((s) => brandTokens.some((b) => resembles(s, b)));
  return lookalike ? warning(FIELD, "url.brand_lookalike", { brand: brand.name }) : null;
}

/** Routers, printers and dev servers: reachable only from inside one network. */
function isLocalHost(host: string): boolean {
  const ipv4 = /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host);
  if ((ipv4 && PRIVATE_IPV4.some((range) => range.test(host))) || PRIVATE_IPV6.test(host))
    return true;
  return host === "localhost" || LOCAL_SUFFIXES.some((suffix) => host.endsWith(suffix));
}

/** `https://intranet`: a web host without a dot only resolves inside a local network. */
function isSingleLabel(host: string): boolean {
  return !host.startsWith("[") && !host.replace(/\.$/, "").includes(".");
}

function analyzeHostUncached(hostname: string): Warning[] {
  const findings: Warning[] = [];
  const host = hostname.replace(/\.$/, "").toLowerCase();
  if (isLocalHost(host)) return [warning(FIELD, "url.local_host", { host })];
  if (host.startsWith("[") || /^\d+\.\d+\.\d+\.\d+$/.test(host)) {
    return [warning(FIELD, "url.ip_host")];
  }
  const asciiLabels = host.split(".");
  const labels = asciiLabels.map(toUnicodeLabel);

  if (asciiLabels.some((l) => l.startsWith("xn--"))) {
    findings.push(warning(FIELD, "url.idn_host", { host: labels.join(".") }));
  }
  const mixed = labels.find(isMixedScript);
  if (mixed) findings.push(warning(FIELD, "url.mixed_script", { label: mixed }));
  const confusable = labels.find(
    (l) => /[^\p{ASCII}]/u.test(l) && /^[\p{ASCII}]*$/u.test(toLatinLookalike(l)),
  );
  if (confusable) {
    findings.push(
      warning(FIELD, "url.confusable_host", {
        label: confusable,
        looksLike: toLatinLookalike(confusable),
      }),
    );
  }

  const tld = asciiLabels[asciiLabels.length - 1] ?? "";
  if (SUSPICIOUS_TLDS.has(tld)) findings.push(warning(FIELD, "url.suspicious_tld", { tld }));
  if (URL_SHORTENERS.has(registrableDomain(host)) || URL_SHORTENERS.has(host)) {
    findings.push(warning(FIELD, "url.shortener"));
  }
  for (const brand of BRANDS) {
    const finding = brandFinding(brand, host, labels);
    if (finding) findings.push(finding);
  }
  return findings;
}

const HOST_CACHE_SIZE = 512;
const hostCache = new Map<string, readonly Warning[]>();

// Batches repeat a host on every row, and the lookalike search is the costly part.
function analyzeHost(hostname: string): Warning[] {
  let findings = hostCache.get(hostname);
  if (!findings) {
    findings = analyzeHostUncached(hostname);
    if (hostCache.size >= HOST_CACHE_SIZE) hostCache.clear();
    hostCache.set(hostname, findings);
  }
  return findings.map((finding) => ({ ...finding }));
}

export function analyzeUrl(raw: string): UrlAnalysis {
  const findings: Warning[] = [];
  let value = raw.trim();

  const invisible = findInvisible(value);
  if (invisible.has("bidi_control")) findings.push(warning(FIELD, "url.bidi_control"));
  if (invisible.has("invisible") || invisible.has("bidi_mark") || invisible.has("control")) {
    findings.push(warning(FIELD, "url.invisible_characters"));
  }

  if (BACKSLASH_AUTHORITY.test(value)) findings.push(warning(FIELD, "url.backslash"));

  if (!hasScheme(value)) {
    if (!BARE_HOST.test(value) && !BARE_IPV4.test(value) && !BARE_LOCALHOST.test(value)) {
      return { normalized: null, findings: [...findings, warning(FIELD, "url.unparseable")] };
    }
    value = `https://${value}`;
    findings.push(warning(FIELD, "url.scheme_added"));
  }

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return { normalized: null, findings: [...findings, warning(FIELD, "url.unparseable")] };
  }

  const scheme = url.protocol.slice(0, -1).toLowerCase();
  if (DANGEROUS_SCHEMES.has(scheme)) {
    findings.push(warning(FIELD, "url.dangerous_scheme", { scheme }));
    return { normalized: value, findings };
  }
  if (scheme === "http") findings.push(warning(FIELD, "url.insecure_http"));
  else if (scheme !== "https") findings.push(warning(FIELD, "url.non_web_scheme", { scheme }));
  if (url.username || url.password) findings.push(warning(FIELD, "url.credentials"));
  if (url.port) findings.push(warning(FIELD, "url.non_standard_port", { port: url.port }));
  if (value.length > LONG_URL_LENGTH) {
    findings.push(warning(FIELD, "url.long", { length: value.length }));
  }
  const web = scheme === "http" || scheme === "https";
  if (web && isSingleLabel(url.hostname)) {
    findings.push(warning(FIELD, "url.local_host", { host: url.hostname.toLowerCase() }));
  } else if (url.hostname) findings.push(...analyzeHost(url.hostname));
  return { normalized: value, findings };
}

/** The link as every scanner reads it alike: scheme and host lowercased; spaces, non-ASCII and
 * backslashes percent-encoded or resolved. */
export function encodeUrl(normalized: string): string {
  const value = RAW_SAFE.test(normalized) ? normalized : new URL(normalized).href;
  return value.replace(AUTHORITY, (_, scheme: string, slashes: string | undefined, host: string) =>
    slashes === undefined
      ? `${scheme.toLowerCase()}${host}`
      : `${scheme.toLowerCase()}${slashes}${host.toLowerCase()}`,
  );
}

/** The web links in a text that phones would make tappable. */
export function linksIn(text: string): string[] {
  return [...text.matchAll(URL_IN_TEXT)].map(([match]) => match.replace(TRAILING_PUNCTUATION, ""));
}
