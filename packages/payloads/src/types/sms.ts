import { defineCodec } from "../core/codec";
import { warning } from "../core/codes";
import { decodePercent, parseQuery } from "../core/percent";
import { resolveNumber } from "../core/phone";
import { checkText, merge } from "../core/text";
import { bodyFindings } from "../safety/actions";

export interface SmsInput {
  number: string;
  message?: string;
  defaultCountry?: string;
}

// GSM 03.38 default alphabet and its extension table (extension characters cost two septets).
const GSM_BASIC = new Set(
  "@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà",
);
const GSM_EXTENSION = new Set("^{}\\[~]|€\f");

export function smsSegments(message: string): number {
  let septets = 0;
  for (const ch of message) {
    if (GSM_BASIC.has(ch)) septets += 1;
    else if (GSM_EXTENSION.has(ch)) septets += 2;
    else {
      // Any other character (á, í, ó, ú, emoji) switches the whole message to UCS-2.
      return message.length <= 70 ? 1 : Math.ceil(message.length / 67);
    }
  }
  return septets <= 160 ? 1 : Math.ceil(septets / 153);
}

export const sms = defineCodec<"sms", SmsInput>(
  "sms",
  (input) => {
    const message = input.message ?? "";
    const resolved = resolveNumber(input.number, input.defaultCountry, "number", false);
    const findings = { issues: [...resolved.issues], warnings: [...resolved.warnings] };
    merge(findings, checkText("message", message, true));
    merge(findings, bodyFindings("message", message));
    const segments = smsSegments(message);
    if (segments > 1) findings.warnings.push(warning("message", "sms.multipart", { segments }));
    // SMSTO:number:message is the ZXing form that both iOS and Android prefill; the RFC 5724
    // sms: URI needs "?body=" on Android but "&body=" on older iOS.
    const payload =
      message === "" ? `SMSTO:${resolved.number}` : `SMSTO:${resolved.number}:${message}`;
    return { payload, ...findings };
  },
  (payload) => {
    const smsto = /^(?:SMSTO|MMSTO):([^:]*)(?::([\s\S]*))?$/i.exec(payload);
    if (smsto) {
      const result: SmsInput = { number: smsto[1] ?? "" };
      if (smsto[2]) result.message = smsto[2];
      return result;
    }
    const uri = /^(?:sms|mms):([^?&]*)(?:[?&]([\s\S]*))?$/i.exec(payload.trim());
    if (!uri) return null;
    const number = decodePercent(uri[1] ?? "");
    const query = parseQuery(uri[2] ?? "", false);
    if (number === null || query === null) return null;
    const result: SmsInput = { number: number.split(",")[0] ?? "" };
    const body = query.get("body");
    if (body) result.message = body;
    return result;
  },
);
