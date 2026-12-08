import { defineCodec } from "../core/codec";
import { issue, warning } from "../core/codes";
import {
  escapeFieldValue,
  parseFieldRecord,
  parseFieldSpans,
  unescapeFieldValue,
} from "../core/fields";
import { checkText, type Findings, merge, utf8Length } from "../core/text";

export type WifiSecurity = "WPA" | "WPA2" | "WPA3" | "WEP" | "nopass";

export interface WifiInput {
  ssid: string;
  security: WifiSecurity;
  password?: string;
  hidden?: boolean;
  /** Quote an all-hex SSID so the legacy ZXing app does not read it as hex bytes. */
  quoteHexSsid?: boolean;
}

const HEX = /^[0-9A-Fa-f]+$/;
const WEP_ASCII_LENGTHS = [5, 13, 16, 29];
const WEP_HEX_LENGTHS = [10, 26, 32, 58];

// The Wi-Fi Alliance WPA3 spec defines T:WPA as "any WPA-Personal", so WPA2 and WPA3 networks
// are both announced as WPA; that is also the only value every scanner understands.
const T_VALUE: Record<WifiSecurity, string> = {
  WPA: "WPA",
  WPA2: "WPA",
  WPA3: "WPA",
  WEP: "WEP",
  nopass: "nopass",
};

function isRawKey(password: string, security: WifiSecurity): boolean {
  if (!HEX.test(password)) return false;
  return security === "WEP" ? WEP_HEX_LENGTHS.includes(password.length) : password.length === 64;
}

function checkPassword(input: WifiInput, findings: Findings): void {
  const password = input.password ?? "";
  if (input.security === "nopass") {
    findings.warnings.push(warning("security", "wifi.open_network"));
    if (password !== "") findings.warnings.push(warning("password", "wifi.password_ignored"));
    return;
  }
  merge(findings, checkText("password", password, false));
  if (password === "") {
    findings.issues.push(issue("password", "required"));
    return;
  }
  if (password.trim() !== password) {
    findings.warnings.push(warning("password", "wifi.leading_trailing_space"));
  }
  if (input.security === "WEP") findings.warnings.push(warning("security", "wifi.wep_insecure"));
  if (isRawKey(password, input.security)) {
    findings.warnings.push(
      warning("password", "wifi.password_hex_key", { digits: password.length }),
    );
  } else if (input.security === "WEP") {
    if (!WEP_ASCII_LENGTHS.includes(password.length)) {
      findings.issues.push(issue("password", "wifi.wep_key_length"));
    }
  } else if (password.length < 8 || password.length > 63) {
    findings.issues.push(issue("password", "wifi.wpa_password_length", { min: 8, max: 63 }));
  }
  if (!/^[\x20-\x7e]*$/.test(password)) {
    findings.warnings.push(warning("password", "wifi.password_non_ascii"));
  }
}

function compile(input: WifiInput) {
  const findings = checkText("ssid", input.ssid, false);
  if (input.ssid === "") findings.issues.push(issue("ssid", "required"));
  if (utf8Length(input.ssid) > 32) {
    findings.issues.push(issue("ssid", "too_long", { max: 32 }));
  }
  if (input.ssid.trim() !== input.ssid) {
    findings.warnings.push(warning("ssid", "wifi.leading_trailing_space"));
  }
  const quote = input.quoteHexSsid === true && HEX.test(input.ssid);
  checkPassword(input, findings);

  const ssid = quote ? `"${input.ssid}"` : escapeFieldValue(input.ssid);
  const parts = [`T:${T_VALUE[input.security]}`, `S:${ssid}`];
  if (input.security !== "nopass") parts.push(`P:${escapeFieldValue(input.password ?? "")}`);
  if (input.hidden) parts.push("H:true");
  return { payload: `WIFI:${parts.join(";")};;`, ...findings };
}

function parseSecurity(t: string | undefined, hasPassword: boolean): WifiSecurity | null {
  switch ((t ?? "").toUpperCase()) {
    case "WPA":
    case "WPA2":
      return "WPA";
    case "SAE":
    case "WPA3":
      return "WPA3";
    case "WEP":
      return "WEP";
    case "NOPASS":
      return "nopass";
    case "":
      return hasPassword ? "WPA" : "nopass";
    default:
      return null;
  }
}

function parse(payload: string): WifiInput | null {
  if (!/^WIFI:/i.test(payload)) return null;
  const fields = parseFieldRecord(payload.slice(5));
  // Enterprise (EAP) networks need identity and method fields this app does not model.
  if (fields.has("E") || fields.has("I")) return null;
  const rawSsid = fields.get("S");
  if (rawSsid === undefined) return null;
  const password = unescapeFieldValue(fields.get("P") ?? "");
  const security = parseSecurity(fields.get("T"), password !== "");
  if (!security) return null;

  const quoted = /^"[0-9A-Fa-f]+"$/.test(rawSsid);
  const result: WifiInput = {
    ssid: quoted ? rawSsid.slice(1, -1) : unescapeFieldValue(rawSsid),
    security,
  };
  if (security !== "nopass") result.password = password;
  if ((fields.get("H") ?? "").toLowerCase() === "true") result.hidden = true;
  if (quoted) result.quoteHexSsid = true;
  return result;
}

export const wifi = defineCodec("wifi", compile, parse);

/** Where the password sits in a WIFI: payload, as written (escapes included), to mask it. */
export function wifiPasswordSpan(
  payload: string,
): { readonly at: number; readonly length: number } | undefined {
  if (!/^WIFI:/i.test(payload)) return undefined;
  const password = parseFieldSpans(payload.slice(5)).get("P");
  if (!password || password.value === "") return undefined;
  return { at: 5 + password.at, length: password.value.length };
}
