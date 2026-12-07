import { defineCodec } from "../core/codec";
import { decodePercent } from "../core/percent";
import { resolveNumber } from "../core/phone";

export interface PhoneInput {
  number: string;
  defaultCountry?: string;
}

export const phone = defineCodec<"phone", PhoneInput>(
  "phone",
  (input) => {
    const { number, issues, warnings } = resolveNumber(
      input.number,
      input.defaultCountry,
      "number",
      false,
    );
    return { payload: `tel:${number}`, issues, warnings };
  },
  (payload) => {
    const match = /^tel:([^;?]*)/i.exec(payload.trim());
    if (!match) return null;
    const number = decodePercent(match[1] ?? "")?.replace(/[\s().-]/g, "");
    return number && /^\+?\d+$/.test(number) ? { number } : null;
  },
);
