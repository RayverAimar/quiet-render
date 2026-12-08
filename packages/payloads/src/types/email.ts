import { defineCodec } from "../core/codec";
import { issue } from "../core/codes";
import { parseFieldRecord, unescapeFieldValue } from "../core/fields";
import { decodePercent, parseQuery } from "../core/percent";
import { checkText, type Findings, merge, normalizeNewlines } from "../core/text";
import { bodyFindings } from "../safety/actions";

export interface EmailInput {
  to: string;
  cc?: string[];
  bcc?: string[];
  subject?: string;
  body?: string;
}

const ADDRESS = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[^\s@<>()[\]\\,;:".]{2,}$/u;

export function isEmailAddress(value: string): boolean {
  return value.length <= 254 && ADDRESS.test(value);
}

// RFC 6068 lets addr-spec keep unreserved characters and some sub-delims; "%", "?", "#", "&"
// and non-ASCII must be percent-encoded as UTF-8.
function encodeAddress(address: string): string {
  return address.replace(/[^A-Za-z0-9\-._~!$'()*+=@]/gu, (c) => encodeURIComponent(c));
}

function checkAddress(field: string, address: string, findings: Findings): void {
  merge(findings, checkText(field, address, false));
  if (address.trim() === "") findings.issues.push(issue(field, "required"));
  else if (!isEmailAddress(address.trim())) {
    findings.issues.push(issue(field, "email.invalid_address", { address: address.trim() }));
  }
}

function compile(input: EmailInput) {
  const findings: Findings = { issues: [], warnings: [] };
  checkAddress("to", input.to, findings);
  for (const [i, a] of (input.cc ?? []).entries()) checkAddress(`cc.${i}`, a, findings);
  for (const [i, a] of (input.bcc ?? []).entries()) checkAddress(`bcc.${i}`, a, findings);
  merge(findings, checkText("subject", input.subject ?? "", false));
  merge(findings, checkText("body", input.body ?? "", true));
  merge(findings, bodyFindings("subject", input.subject ?? ""));
  merge(findings, bodyFindings("body", input.body ?? ""));

  const headers: string[] = [];
  const list = (addresses: readonly string[] | undefined) =>
    (addresses ?? []).map((a) => encodeAddress(a.trim())).join(",");
  if (input.cc?.length) headers.push(`cc=${list(input.cc)}`);
  if (input.bcc?.length) headers.push(`bcc=${list(input.bcc)}`);
  if (input.subject) headers.push(`subject=${encodeURIComponent(input.subject)}`);
  // RFC 6068 section 5: line breaks in the body are encoded as %0D%0A.
  if (input.body) headers.push(`body=${encodeURIComponent(normalizeNewlines(input.body, "\r\n"))}`);
  const query = headers.length > 0 ? `?${headers.join("&")}` : "";
  return { payload: `mailto:${encodeAddress(input.to.trim())}${query}`, ...findings };
}

function addresses(value: string | undefined): string[] {
  return (value ?? "")
    .split(",")
    .map((a) => a.trim())
    .filter((a) => a !== "");
}

function fromParts(to: string[], cc: string[], bcc: string[], subject?: string, body?: string) {
  const [first, ...rest] = to;
  if (first === undefined) return null;
  const result: EmailInput = { to: first };
  if (rest.length > 0 || cc.length > 0) result.cc = [...rest, ...cc];
  if (bcc.length > 0) result.bcc = bcc;
  if (subject) result.subject = subject;
  if (body) result.body = normalizeNewlines(body, "\n");
  return result;
}

function parseMailto(payload: string): EmailInput | null {
  const question = payload.indexOf("?");
  const path = decodePercent(question < 0 ? payload.slice(7) : payload.slice(7, question));
  const query = parseQuery(question < 0 ? "" : payload.slice(question + 1), false);
  if (path === null || query === null) return null;
  return fromParts(
    [...addresses(path), ...addresses(query.get("to"))],
    addresses(query.get("cc")),
    addresses(query.get("bcc")),
    query.get("subject"),
    query.get("body"),
  );
}

function parseMatmsg(payload: string): EmailInput | null {
  const fields = parseFieldRecord(payload.slice(7));
  const get = (key: string) => {
    const value = fields.get(key);
    return value === undefined ? undefined : unescapeFieldValue(value);
  };
  return fromParts(addresses(get("TO")), [], [], get("SUB"), get("BODY"));
}

export const email = defineCodec("email", compile, (payload) => {
  const value = payload.trim();
  if (/^mailto:/i.test(value)) return parseMailto(value);
  if (/^MATMSG:/i.test(value)) return parseMatmsg(value);
  return null;
});
