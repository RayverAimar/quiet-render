import { issue, type Warning, warning } from "../core/codes";
import { parseFieldRecord } from "../core/fields";
import { decodePercent } from "../core/percent";
import type { Findings } from "../core/text";
import { detectPaymentPayload } from "./payment";
import { analyzeUrl, linksIn } from "./url";

// Hidden characters are reported by the text check, and the rest only describe the Link form.
export const QUIET_URL_CODES: ReadonlySet<string> = new Set([
  "url.scheme_added",
  "url.reencoded",
  "url.unparseable",
  "url.invisible_characters",
  "url.bidi_control",
]);
const DIALED = /^(?:tel|sms|smsto|mms|mmsto):([^:?;]*)/i;
// Scanners act on these prefixes instead of showing plain text.
const ACTIONABLE_PREFIX =
  /^(?:https?:\/\/|www\.|wifi:|begin:vcard|begin:vcalendar|begin:vevent|mailto:|matmsg:|smsto:|sms:|mmsto:|tel:|geo:|mecard:)/i;
const AUTHORITY_FORM = /^[a-z][a-z0-9+.-]*:\/\//i;

function unique(field: string, findings: readonly Warning[]): Warning[] {
  const seen = new Map<string, Warning>();
  for (const finding of findings) {
    if (QUIET_URL_CODES.has(finding.code)) continue;
    const key = `${finding.code} ${JSON.stringify(finding.params ?? {})}`;
    if (!seen.has(key)) seen.set(key, { ...finding, field });
  }
  return [...seen.values()];
}

/** `tel:*21*…#` dials a service code (USSD/MMI), such as one that forwards every call elsewhere. */
export function dialsServiceCode(payload: string): boolean {
  const raw = DIALED.exec(payload.trim())?.[1] ?? "";
  // Raw text too: one malformed escape makes the strict decode fail and would hide a `%2A`.
  return /[*#]|%2a|%23/i.test(raw) || /[*#]/.test(decodePercent(raw) ?? "");
}

export function isOpenWifi(payload: string): boolean {
  const value = payload.trim();
  if (!/^WIFI:/i.test(value)) return false;
  const fields = parseFieldRecord(value.slice(5));
  const security = (fields.get("T") ?? "").toUpperCase();
  return security === "NOPASS" || (security === "" && !fields.get("P"));
}

/** What the links phones make tappable in a text would do. */
export function linkFindings(field: string, text: string): Warning[] {
  return unique(
    field,
    linksIn(text).flatMap((link) => analyzeUrl(link).findings),
  );
}

export function isActionPayload(text: string): boolean {
  return ACTIONABLE_PREFIX.test(text.trim());
}

/** A message body: the links in it, any payment link, and a payload a scanner would act on. */
export function bodyFindings(field: string, text: string): Findings {
  const issues = detectPaymentPayload(text).isPayment
    ? [issue(field, "payment_payload_refused")]
    : [];
  const value = text.trim();
  const warnings: Warning[] = [];
  if (isActionPayload(value)) warnings.push(warning(field, "text.interpreted_as_other_type"));
  if (dialsServiceCode(value)) warnings.push(warning(field, "phone.service_code"));
  if (isOpenWifi(value)) warnings.push(warning(field, "wifi.open_network"));
  return { issues, warnings: [...warnings, ...linkFindings(field, text)] };
}

/** What a phone does with the whole text instead of showing it: dial, join a network, open it. */
export function actionFindings(field: string, text: string): Warning[] {
  const value = text.trim();
  const findings: Warning[] = [];
  if (dialsServiceCode(value)) findings.push(warning(field, "phone.service_code"));
  if (isOpenWifi(value)) findings.push(warning(field, "wifi.open_network"));
  if (value === "" || /\s/.test(value)) return findings;
  // "Nota:hola" is text; only script schemes and scheme:// addresses act as links.
  const link = analyzeUrl(value).findings.filter(
    (finding) => finding.code !== "url.non_web_scheme" || AUTHORITY_FORM.test(value),
  );
  return [...findings, ...unique(field, link)];
}

/** Text as a phone treats it: the action it starts, or else the links it makes tappable. */
export function textFindings(field: string, text: string): Warning[] {
  const actions = actionFindings(field, text);
  return /\s/.test(text.trim()) ? [...actions, ...linkFindings(field, text)] : actions;
}
