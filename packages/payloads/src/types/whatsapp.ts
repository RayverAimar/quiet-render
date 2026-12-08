import { defineCodec } from "../core/codec";
import { warning } from "../core/codes";
import { parseQuery } from "../core/percent";
import { isMobileNumber, resolveNumber } from "../core/phone";
import { checkText, merge } from "../core/text";
import { bodyFindings } from "../safety/actions";

export interface WhatsappInput {
  phone: string;
  text?: string;
  defaultCountry?: string;
}

const WA_ME = /^https?:\/\/(?:www\.)?wa\.me\/(\d+)\/?(?:\?([\s\S]*))?$/i;
const API = /^(?:https?:\/\/(?:api|www)\.whatsapp\.com\/send\/?|whatsapp:\/\/send\/?)\?([\s\S]*)$/i;

export const whatsapp = defineCodec<"whatsapp", WhatsappInput>(
  "whatsapp",
  (input) => {
    const text = input.text ?? "";
    const resolved = resolveNumber(input.phone, input.defaultCountry, "phone", true);
    const findings = { issues: [...resolved.issues], warnings: [...resolved.warnings] };
    if (resolved.issues.length === 0 && isMobileNumber(resolved.number) === false) {
      findings.warnings.push(warning("phone", "phone.not_mobile"));
    }
    merge(findings, checkText("text", text, true));
    merge(findings, bodyFindings("text", text));
    const digits = resolved.number.replace(/^\+/, "");
    const query = text === "" ? "" : `?text=${encodeURIComponent(text)}`;
    return { payload: `https://wa.me/${digits}${query}`, ...findings };
  },
  (payload) => {
    const value = payload.trim();
    const waMe = WA_ME.exec(value);
    const api = waMe ? null : API.exec(value);
    const query = parseQuery((waMe ? waMe[2] : api?.[1]) ?? "", true);
    if ((!waMe && !api) || query === null) return null;
    const phone = waMe ? waMe[1] : query.get("phone")?.replace(/\D/g, "");
    if (!phone) return null;
    const result: WhatsappInput = { phone: `+${phone}` };
    const text = query.get("text");
    if (text) result.text = text;
    return result;
  },
);
