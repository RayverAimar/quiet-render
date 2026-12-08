import { defineCodec } from "../core/codec";
import { issue } from "../core/codes";
import {
  escapeText,
  joinContentLines,
  parseContentLines,
  splitUnescaped,
  unescapeText,
} from "../core/content-lines";
import { checkText, type Findings, merge } from "../core/text";
import { bodyFindings } from "../safety/actions";
import { analyzeUrl, encodeUrl } from "../safety/url";
import { isEmailAddress } from "./email";

export type VCardPhoneType = "cell" | "work" | "home" | "fax" | "voice";
export type VCardPlace = "work" | "home";

export interface VCardPhone {
  number: string;
  type?: VCardPhoneType;
}

export interface VCardEmail {
  address: string;
  type?: VCardPlace;
}

export interface VCardAddress {
  street?: string;
  locality?: string;
  region?: string;
  postalCode?: string;
  country?: string;
  type?: VCardPlace;
}

export interface VCardInput {
  firstName?: string;
  lastName?: string;
  middleName?: string;
  prefix?: string;
  suffix?: string;
  /** FN; derived from the name parts (or the organization) when absent. */
  formattedName?: string;
  organization?: string;
  title?: string;
  phones?: VCardPhone[];
  emails?: VCardEmail[];
  urls?: string[];
  addresses?: VCardAddress[];
  note?: string;
}

const PHONE_TYPES: Record<VCardPhoneType, string> = {
  cell: "CELL",
  work: "WORK,VOICE",
  home: "HOME,VOICE",
  fax: "FAX",
  voice: "VOICE",
};

const TEXT_FIELDS = [
  "firstName",
  "lastName",
  "middleName",
  "prefix",
  "suffix",
  "formattedName",
  "organization",
  "title",
] as const;

const ADDRESS_PARTS = ["street", "locality", "region", "postalCode", "country"] as const;

function formattedName(input: VCardInput): string {
  if (input.formattedName?.trim()) return input.formattedName.trim();
  const parts = [input.prefix, input.firstName, input.middleName, input.lastName, input.suffix];
  const name = parts
    .map((p) => p?.trim() ?? "")
    .filter((p) => p !== "")
    .join(" ");
  return name || (input.organization?.trim() ?? "");
}

function withType(name: string, type: string | undefined): string {
  return type ? `${name};TYPE=${type}` : name;
}

function checkFields(input: VCardInput, findings: Findings): void {
  for (const key of TEXT_FIELDS) merge(findings, checkText(key, input[key] ?? "", false));
  merge(findings, checkText("note", input.note ?? "", true));
  if (formattedName(input) === "") findings.issues.push(issue("firstName", "vcard.name_required"));

  input.phones?.forEach((p, i) => {
    const field = `phones.${i}.number`;
    const digits = p.number.replace(/\D/g, "");
    if (p.number.trim() === "") findings.issues.push(issue(field, "required"));
    else if (!/^\+?[\d\s().\-/]+$/.test(p.number.trim())) {
      findings.issues.push(issue(field, "phone.invalid_characters"));
    } else if (digits.length < 3 || digits.length > 15) {
      findings.issues.push(issue(field, "phone.invalid_length"));
    }
  });
  input.emails?.forEach((e, i) => {
    const field = `emails.${i}.address`;
    merge(findings, checkText(field, e.address, false));
    if (!isEmailAddress(e.address.trim())) {
      findings.issues.push(issue(field, "email.invalid_address", { address: e.address.trim() }));
    }
  });
  input.addresses?.forEach((a, i) => {
    for (const part of ADDRESS_PARTS) {
      merge(findings, checkText(`addresses.${i}.${part}`, a[part] ?? "", part === "street"));
    }
  });
}

function compile(input: VCardInput) {
  const findings: Findings = { issues: [], warnings: [] };
  checkFields(input, findings);

  const urls = (input.urls ?? []).map((raw, i) => {
    const field = `urls.${i}`;
    const { normalized, findings: urlFindings } = analyzeUrl(raw);
    if (normalized === null) findings.issues.push(issue(field, "url.invalid"));
    else if (urlFindings.some((f) => f.code === "url.dangerous_scheme")) {
      findings.issues.push(issue(field, "url.dangerous_scheme"));
    }
    findings.warnings.push(...urlFindings.map((f) => ({ ...f, field })));
    return normalized === null ? "" : encodeUrl(normalized);
  });
  merge(findings, bodyFindings("note", input.note ?? ""));

  const name = [input.lastName, input.firstName, input.middleName, input.prefix, input.suffix];
  const lines = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `N:${name.map((p) => escapeText(p?.trim() ?? "")).join(";")}`,
    `FN:${escapeText(formattedName(input))}`,
  ];
  if (input.organization?.trim()) lines.push(`ORG:${escapeText(input.organization.trim())}`);
  if (input.title?.trim()) lines.push(`TITLE:${escapeText(input.title.trim())}`);
  for (const p of input.phones ?? []) {
    lines.push(`${withType("TEL", p.type && PHONE_TYPES[p.type])}:${p.number.trim()}`);
  }
  for (const e of input.emails ?? []) {
    lines.push(
      `EMAIL;TYPE=INTERNET${e.type ? `,${e.type.toUpperCase()}` : ""}:${e.address.trim()}`,
    );
  }
  // URL is a uri value, not text: escaping its commas would change the link.
  for (const u of urls) lines.push(`URL:${u}`);
  for (const a of input.addresses ?? []) {
    // ADR components: post office box; extended address; street; locality; region; code; country.
    const parts = ["", "", ...ADDRESS_PARTS.map((k) => escapeText(a[k]?.trim() ?? ""))];
    lines.push(`${withType("ADR", a.type?.toUpperCase())}:${parts.join(";")}`);
  }
  if (input.note?.trim()) lines.push(`NOTE:${escapeText(input.note.trim())}`);
  lines.push("END:VCARD");
  return { payload: joinContentLines(lines), ...findings };
}

function phoneType(types: readonly string[]): VCardPhoneType | undefined {
  if (types.includes("CELL") || types.includes("MOBILE")) return "cell";
  if (types.includes("FAX")) return "fax";
  if (types.includes("WORK")) return "work";
  if (types.includes("HOME")) return "home";
  if (types.includes("VOICE")) return "voice";
  return undefined;
}

function place(types: readonly string[]): VCardPlace | undefined {
  if (types.includes("WORK")) return "work";
  if (types.includes("HOME")) return "home";
  return undefined;
}

type TextField = (typeof TEXT_FIELDS)[number] | "note";

function setText(target: VCardInput, key: TextField, value: string): void {
  if (value !== "") target[key] = value;
}

function parse(payload: string): VCardInput | null {
  const lines = parseContentLines(payload.trim());
  if (lines[0]?.name !== "BEGIN" || lines[0].value.toUpperCase() !== "VCARD") return null;
  const result: VCardInput = {};
  for (const { name, params, value } of lines) {
    const types = params.get("TYPE") ?? [];
    switch (name) {
      case "N": {
        const [last = "", first = "", middle = "", prefix = "", suffix = ""] = splitUnescaped(
          value,
          ";",
        ).map(unescapeText);
        setText(result, "lastName", last);
        setText(result, "firstName", first);
        setText(result, "middleName", middle);
        setText(result, "prefix", prefix);
        setText(result, "suffix", suffix);
        break;
      }
      case "FN":
        setText(result, "formattedName", unescapeText(value));
        break;
      case "ORG":
        setText(result, "organization", splitUnescaped(value, ";").map(unescapeText).join(" "));
        break;
      case "TITLE":
      case "NOTE":
        setText(result, name === "TITLE" ? "title" : "note", unescapeText(value));
        break;
      case "TEL": {
        const phone: VCardPhone = { number: value };
        const type = phoneType(types);
        if (type) phone.type = type;
        result.phones = [...(result.phones ?? []), phone];
        break;
      }
      case "EMAIL": {
        const email: VCardEmail = { address: value };
        const type = place(types);
        if (type) email.type = type;
        result.emails = [...(result.emails ?? []), email];
        break;
      }
      case "URL":
        result.urls = [...(result.urls ?? []), value];
        break;
      case "ADR": {
        const parts = splitUnescaped(value, ";").map(unescapeText).slice(2);
        const address: VCardAddress = {};
        ADDRESS_PARTS.forEach((key, i) => {
          if (parts[i]) address[key] = parts[i];
        });
        const type = place(types);
        if (type) address.type = type;
        result.addresses = [...(result.addresses ?? []), address];
        break;
      }
    }
  }
  const { formattedName: fn, ...rest } = result;
  return fn === formattedName(rest) ? rest : result;
}

export const vcard = defineCodec("vcard", compile, parse);
