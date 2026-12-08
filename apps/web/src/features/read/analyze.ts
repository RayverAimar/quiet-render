import {
  actionFindings,
  analyzeUrl,
  checkText,
  type DetectedContent,
  detectContentType,
  dialsServiceCode,
  type EventMoment,
  type HiddenKind,
  hiddenKindOf,
  type IssueCode,
  linksIn,
  QUIET_URL_CODES,
  type Severity,
  toUnicodeLabel,
  type Warning,
  type WarningCode,
  type WifiSecurity,
  wifiPasswordSpan,
} from "@quiet-render/payloads";

export type ContentKind = DetectedContent["type"];

/** A character that can't be seen or that reorders what is shown. */
export interface HiddenFinding {
  readonly code: IssueCode | WarningCode;
  readonly kind: HiddenKind;
  readonly codePoint: string;
  readonly severity: Severity;
}

export interface Link {
  /** What the browser would open, after normalization. */
  readonly href: string;
  readonly host: string;
  /** The host as its letters read, `xn--` labels decoded. */
  readonly displayHost: string;
  readonly findings: readonly Warning[];
}

/** Where in the text a secret sits, such as a WiFi password, to be shown masked. */
export interface Secret {
  readonly at: number;
  readonly length: number;
}

/** The facts that matter in content with fields, so they need not be read out of raw text. */
export type Summary =
  | {
      readonly kind: "wifi";
      readonly network: string;
      readonly security: WifiSecurity;
      readonly password: string | undefined;
      readonly hidden: boolean;
    }
  | {
      readonly kind: "event";
      readonly title: string;
      readonly start: EventMoment;
      readonly end: EventMoment | undefined;
      readonly allDay: boolean;
      /** Times written in UTC, to be shown in this device's zone; otherwise wall-clock. */
      readonly utc: boolean;
      readonly location: string | undefined;
    }
  | {
      readonly kind: "vcard";
      readonly name: string;
      readonly organization: string | undefined;
      readonly phones: readonly string[];
      readonly emails: readonly string[];
    };

export type Analysis =
  /** `link`: a payment request link (bitcoin:, upi://pay…) rather than a merchant QR. */
  | { readonly kind: "payment"; readonly link: boolean }
  | {
      readonly kind: Exclude<ContentKind, "payment">;
      readonly text: string;
      readonly link: Link | undefined;
      /** Links carried inside other content (a contact's website, an event description). */
      readonly embedded: readonly Link[];
      /** What the whole text would do as an address that is not a web page: javascript:, ftp://… */
      readonly opens: readonly Warning[];
      readonly hidden: readonly HiddenFinding[];
      readonly secret: Secret | undefined;
      readonly summary: Summary | undefined;
    };

export type Level = "clear" | "caution" | "danger";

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
    const kind = hiddenKindOf(code);
    const { codePoint = "" } = params ?? {};
    return kind ? [{ code, kind, codePoint: String(codePoint), severity }] : [];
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
    displayHost: url.host.split(".").map(toUnicodeLabel).join(".") || url.href,
    findings: findings.filter((finding) => !QUIET_URL_CODES.has(finding.code)),
  };
}

function secretIn(kind: ContentKind, text: string): Secret | undefined {
  return kind === "wifi" ? wifiPasswordSpan(text) : undefined;
}

function urlsIn(...texts: readonly (string | undefined)[]): string[] {
  return texts.flatMap((text) => linksIn(text ?? ""));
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

function summaryOf(detected: DetectedContent): Summary | undefined {
  switch (detected.type) {
    case "wifi": {
      const { ssid, security, password, hidden = false } = detected.input;
      return { kind: "wifi", network: ssid, security, password, hidden };
    }
    case "event": {
      const { title, start, end, allDay = false, utcOffsetMinutes, location } = detected.input;
      const utc = utcOffsetMinutes !== undefined;
      return { kind: "event", title, start, end, allDay, utc, location };
    }
    case "vcard": {
      const {
        formattedName,
        firstName,
        lastName,
        organization,
        phones = [],
        emails = [],
      } = detected.input;
      return {
        kind: "vcard",
        name: formattedName?.trim() || [firstName, lastName].filter(Boolean).join(" "),
        organization,
        phones: phones.map((phone) => phone.number),
        emails: emails.map((email) => email.address),
      };
    }
    default:
      return undefined;
  }
}

/** What a decoded payload does and what in it deserves a second look. Never touches the network. */
export function analyzePayload(text: string): Analysis {
  const detected = detectContentType(text);
  if (detected.type === "payment") {
    return { kind: "payment", link: detected.detection.reason.startsWith("payment_link") };
  }
  const link = LINK_KINDS.has(detected.type) ? toLink(text, true) : undefined;
  // `tel:*21*…#` is no number the phone codec accepts, but it still dials.
  const dials = detected.type === "text" && dialsServiceCode(text);
  return {
    kind: dials ? "phone" : detected.type,
    text,
    link,
    embedded: embeddedIn(detected),
    opens: link ? [] : actionFindings("payload", text),
    hidden: hiddenIn(text),
    secret: secretIn(detected.type, text),
    summary: summaryOf(detected),
  };
}

/** Whether the content leads anywhere, so "check where it leads" means something. */
export function leadsSomewhere(analysis: Analysis): boolean {
  return (
    analysis.kind !== "payment" && (analysis.link !== undefined || analysis.embedded.length > 0)
  );
}

export function levelOf(analysis: Analysis): Level {
  if (analysis.kind === "payment") return "danger";
  const severities = [
    ...analysis.hidden.map((finding) => finding.severity),
    ...analysis.opens.map((finding) => finding.severity),
    ...[analysis.link, ...analysis.embedded].flatMap((link) =>
      (link?.findings ?? []).map((finding) => finding.severity),
    ),
  ];
  if (severities.includes("danger")) return "danger";
  return severities.includes("warn") ? "caution" : "clear";
}

/** Only a link with something to look at asks first; one with no signs of risk just opens. */
export function asksBeforeOpening(level: Level): boolean {
  return level !== "clear";
}
