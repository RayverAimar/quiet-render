export type Severity = "info" | "warn" | "danger";

export const ISSUE_CODES = [
  "required",
  "too_long",
  "out_of_range",
  "not_a_number",
  "text.control_character",
  "text.bidi_control",
  "text.newline_not_allowed",
  "url.invalid",
  "url.dangerous_scheme",
  "wifi.wpa_password_length",
  "wifi.wep_key_length",
  "phone.invalid_characters",
  "phone.invalid_length",
  "phone.country_code_required",
  "phone.unknown_country",
  "email.invalid_address",
  "event.invalid_date",
  "event.invalid_time",
  "event.end_before_start",
  "event.invalid_time_zone",
  "vcard.name_required",
  "payment_payload_refused",
] as const;

export type IssueCode = (typeof ISSUE_CODES)[number];

export const WARNING_SEVERITY = {
  "text.invisible_character": "warn",
  "text.bidi_mark": "warn",
  "text.interpreted_as_other_type": "warn",
  "url.scheme_added": "info",
  "url.reencoded": "info",
  "url.unparseable": "danger",
  "url.dangerous_scheme": "danger",
  "url.non_web_scheme": "warn",
  "url.insecure_http": "warn",
  "url.credentials": "danger",
  "url.backslash": "danger",
  "url.ip_host": "warn",
  "url.local_host": "warn",
  "url.non_standard_port": "info",
  "url.idn_host": "warn",
  "url.mixed_script": "danger",
  "url.confusable_host": "danger",
  "url.invisible_characters": "danger",
  "url.bidi_control": "danger",
  "url.long": "warn",
  "url.shortener": "warn",
  "url.suspicious_tld": "warn",
  "url.brand_lookalike": "danger",
  "url.brand_unofficial_domain": "warn",
  "wifi.wep_insecure": "warn",
  "wifi.open_network": "warn",
  "wifi.password_ignored": "info",
  "wifi.password_hex_key": "info",
  "wifi.password_non_ascii": "warn",
  "wifi.leading_trailing_space": "warn",
  "phone.no_country_code": "warn",
  "phone.unusual_length": "warn",
  "phone.default_country_applied": "info",
  "phone.service_code": "danger",
  "phone.not_mobile": "warn",
  "sms.multipart": "info",
  "geo.null_island": "warn",
  "geo.pole_longitude_ignored": "info",
  "event.floating_time": "info",
  "event.no_end": "info",
  "event.past": "warn",
} as const satisfies Record<string, Severity>;

export type WarningCode = keyof typeof WARNING_SEVERITY;

/** The warnings that ask for a second look without making the content dangerous. */
export type CautionCode = {
  [K in WarningCode]: (typeof WARNING_SEVERITY)[K] extends "warn" ? K : never;
}[WarningCode];

export const WARNING_CODES = Object.keys(WARNING_SEVERITY) as WarningCode[];

export type Params = Readonly<Record<string, string | number>>;

export interface Issue {
  readonly field: string;
  readonly code: IssueCode;
  readonly params?: Params;
}

export interface Warning {
  readonly field: string;
  readonly code: WarningCode;
  readonly severity: Severity;
  readonly params?: Params;
}

export function issue(field: string, code: IssueCode, params?: Params): Issue {
  return params ? { field, code, params } : { field, code };
}

export function warning(field: string, code: WarningCode, params?: Params): Warning {
  const severity = WARNING_SEVERITY[code];
  return params ? { field, code, severity, params } : { field, code, severity };
}

/** Caution-level warnings, the one most worth a look first. */
export const CAUTION_ORDER: readonly CautionCode[] = [
  "url.local_host",
  "url.brand_unofficial_domain",
  "url.suspicious_tld",
  "url.shortener",
  "url.ip_host",
  "url.idn_host",
  "url.non_web_scheme",
  "url.insecure_http",
  "text.invisible_character",
  "text.bidi_mark",
  "phone.no_country_code",
  "phone.unusual_length",
  "phone.not_mobile",
  "wifi.open_network",
  "wifi.wep_insecure",
  "wifi.password_non_ascii",
  "wifi.leading_trailing_space",
  "geo.null_island",
  "event.past",
  "url.long",
  "text.interpreted_as_other_type",
];

/** Where a code stands among the cautions; anything else sorts after them. */
export function cautionRank(code: string): number {
  const rank = (CAUTION_ORDER as readonly string[]).indexOf(code);
  return rank === -1 ? CAUTION_ORDER.length : rank;
}

export type HiddenKind = "control" | "bidi_control" | "bidi_mark" | "invisible";

/** The codes that report a character which can't be seen or which reorders what is shown. */
export const HIDDEN_CHARACTER_KINDS = {
  "text.control_character": "control",
  "text.bidi_control": "bidi_control",
  "text.bidi_mark": "bidi_mark",
  "text.invisible_character": "invisible",
  "url.invisible_characters": "invisible",
  "url.bidi_control": "bidi_control",
} as const satisfies Partial<Record<IssueCode | WarningCode, HiddenKind>>;

export type HiddenCharacterCode = keyof typeof HIDDEN_CHARACTER_KINDS;

export const HIDDEN_CHARACTER_CODES: ReadonlySet<string> = new Set(
  Object.keys(HIDDEN_CHARACTER_KINDS),
);

export function hiddenKindOf(code: string): HiddenKind | undefined {
  return Object.hasOwn(HIDDEN_CHARACTER_KINDS, code)
    ? HIDDEN_CHARACTER_KINDS[code as HiddenCharacterCode]
    : undefined;
}
