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
  "vcard.name_required",
  "payment_payload_refused",
] as const;

export type IssueCode = (typeof ISSUE_CODES)[number];

export const WARNING_SEVERITY = {
  "text.invisible_character": "warn",
  "text.bidi_mark": "warn",
  "text.interpreted_as_other_type": "info",
  "url.scheme_added": "info",
  "url.reencoded": "info",
  "url.unparseable": "danger",
  "url.dangerous_scheme": "danger",
  "url.non_web_scheme": "warn",
  "url.insecure_http": "warn",
  "url.credentials": "danger",
  "url.ip_host": "warn",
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
  "wifi.open_network": "info",
  "wifi.password_ignored": "info",
  "wifi.ssid_hex_like": "warn",
  "wifi.password_hex_key": "info",
  "wifi.password_non_ascii": "warn",
  "wifi.leading_trailing_space": "warn",
  "phone.no_country_code": "warn",
  "phone.unusual_length": "warn",
  "phone.default_country_applied": "info",
  "sms.multipart": "info",
  "geo.null_island": "warn",
  "geo.pole_longitude_ignored": "info",
  "event.floating_time": "info",
  "event.no_end": "info",
} as const satisfies Record<string, Severity>;

export type WarningCode = keyof typeof WARNING_SEVERITY;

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
