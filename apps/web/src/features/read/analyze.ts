import {
  analyzeUrl,
  checkText,
  type DetectedContent,
  detectContentType,
  type Severity,
  type Warning,
} from "@quiet-render/payloads";

export type ContentKind = DetectedContent["type"];

export type HiddenKind = "control" | "bidi_control" | "bidi_mark" | "invisible";

/** A character that can't be seen or that reorders what is shown. */
export interface HiddenFinding {
  readonly kind: HiddenKind;
  readonly codePoint: string;
  readonly severity: Severity;
}

export interface Link {
  /** What the browser would open, after normalization. */
  readonly href: string;
  readonly host: string;
  readonly findings: readonly Warning[];
}

export type Analysis =
  | { readonly kind: "payment" }
  | {
      readonly kind: Exclude<ContentKind, "payment">;
      readonly text: string;
      readonly link: Link | undefined;
      /** Links carried inside other content (a contact's website, an event description). */
      readonly embedded: readonly Link[];
      readonly hidden: readonly HiddenFinding[];
    };

export type Level = "clear" | "caution" | "danger";

const HIDDEN_CODES: Readonly<Record<string, HiddenKind>> = {
  "text.control_character": "control",
  "text.bidi_control": "bidi_control",
  "text.bidi_mark": "bidi_mark",
  "text.invisible_character": "invisible",
};

// Hidden characters are reported once, with their code point, by the text check.
const SKIPPED_URL_CODES = new Set([
  "url.scheme_added",
  "url.reencoded",
  "url.invisible_characters",
  "url.bidi_control",
]);

const LINK_KINDS = new Set<ContentKind>(["url", "whatsapp"]);

function hiddenIn(text: string): HiddenFinding[] {
  const { issues, warnings } = checkText("payload", text, true);
  return [
    ...issues.map((issue) => ({
      code: issue.code,
      params: issue.params,
      severity: "danger" as const,
    })),
    ...warnings,
  ].flatMap(({ code, params, severity }) => {
    const kind = HIDDEN_CODES[code];
    const { codePoint = "" } = params ?? {};
    return kind ? [{ kind, codePoint: String(codePoint), severity }] : [];
  });
}

function toLink(raw: string, webOnly: boolean): Link | undefined {
  const { normalized, findings } = analyzeUrl(raw.trim());
  if (normalized === null) return undefined;
  const url = new URL(normalized);
  const web = url.protocol === "https:" || url.protocol === "http:";
  if (webOnly && !web) return undefined;
  return {
    href: url.href,
    host: url.host || url.href,
    findings: findings.filter((finding) => !SKIPPED_URL_CODES.has(finding.code)),
  };
}

// Phones turn these into tappable links inside contacts, events, messages and plain text.
const URL_IN_TEXT = /\b(?:https?:\/\/|www\.)[^\s<>"'`]+/giu;
const TRAILING_PUNCTUATION = /[.,;:!?)\]}'"»]+$/u;

function urlsIn(...texts: readonly (string | undefined)[]): string[] {
  return texts.flatMap((text) =>
    [...(text ?? "").matchAll(URL_IN_TEXT)].map(([match]) =>
      match.replace(TRAILING_PUNCTUATION, ""),
    ),
  );
}

function carriedUrls(detected: DetectedContent): string[] {
  switch (detected.type) {
    case "vcard": {
      const { urls = [], note, organization, title } = detected.input;
      return [...urls, ...urlsIn(note, organization, title)];
    }
    case "event":
      return urlsIn(detected.input.title, detected.input.location, detected.input.description);
    case "email":
      return urlsIn(detected.input.subject, detected.input.body);
    case "sms":
      return urlsIn(detected.input.message);
    case "text":
      return urlsIn(detected.input.text);
    default:
      return [];
  }
}

function embeddedIn(detected: DetectedContent): Link[] {
  const links = new Map<string, Link>();
  for (const raw of carriedUrls(detected)) {
    const link = toLink(raw, false);
    if (link && !links.has(link.href)) links.set(link.href, link);
  }
  return [...links.values()];
}

/** What a decoded payload does and what in it deserves a second look. Never touches the network. */
export function analyzePayload(text: string): Analysis {
  const detected = detectContentType(text);
  if (detected.type === "payment") return { kind: "payment" };
  return {
    kind: detected.type,
    text,
    link: LINK_KINDS.has(detected.type) ? toLink(text, true) : undefined,
    embedded: embeddedIn(detected),
    hidden: hiddenIn(text),
  };
}

export function levelOf(analysis: Analysis): Level {
  if (analysis.kind === "payment") return "danger";
  const severities = [
    ...analysis.hidden.map((finding) => finding.severity),
    ...[analysis.link, ...analysis.embedded].flatMap((link) =>
      (link?.findings ?? []).map((finding) => finding.severity),
    ),
  ];
  if (severities.includes("danger")) return "danger";
  return severities.includes("warn") ? "caution" : "clear";
}

/** A run of text or one hidden character; `at` is its offset in the text. */
export type Piece =
  | { readonly at: number; readonly text: string }
  | { readonly at: number; readonly codePoint: string };

// Bidi controls and marks, zero-width characters and fillers, controls other than tab and newlines.
const HIDDEN_RANGES: readonly (readonly [number, number])[] = [
  [0x00, 0x08],
  [0x0b, 0x0c],
  [0x0e, 0x1f],
  [0x7f, 0x9f],
  [0xad, 0xad],
  [0x34f, 0x34f],
  [0x61c, 0x61c],
  [0x115f, 0x1160],
  [0x17b4, 0x17b5],
  [0x180e, 0x180e],
  [0x200b, 0x200b],
  [0x200e, 0x200f],
  [0x202a, 0x202e],
  [0x2060, 0x2064],
  [0x2066, 0x2069],
  [0x3164, 0x3164],
  [0xfeff, 0xfeff],
  [0xffa0, 0xffa0],
];

function isHidden(cp: number): boolean {
  return HIDDEN_RANGES.some(([from, to]) => cp >= from && cp <= to);
}

function codePointLabel(cp: number): string {
  return `U+${cp.toString(16).toUpperCase().padStart(4, "0")}`;
}

/** The text with every hidden character split out, so it can be shown as a visible marker. */
export function revealHidden(text: string): Piece[] {
  const pieces: Piece[] = [];
  let runStart = 0;
  let at = 0;
  for (const char of text) {
    const cp = char.codePointAt(0) ?? 0;
    if (isHidden(cp)) {
      if (at > runStart) pieces.push({ at: runStart, text: text.slice(runStart, at) });
      pieces.push({ at, codePoint: codePointLabel(cp) });
      runStart = at + char.length;
    }
    at += char.length;
  }
  if (at > runStart) pieces.push({ at: runStart, text: text.slice(runStart) });
  return pieces;
}
