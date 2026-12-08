import { sms } from "@quiet-render/payloads";
import { content } from "../messages";
import { compileWith, DEFAULT_COUNTRY, defineContent } from "../spec";
import { phoneExample } from "./phoneExample";

export default defineContent({
  type: "sms",
  label: content.keys.typeSms,
  empty: { country: DEFAULT_COUNTRY, number: "", message: "" },
  filePrefix: "sms",
  name: (draft) => draft.number,
  fields: [
    { key: "country", kind: "country", label: content.keys.country, half: true },
    {
      key: "number",
      kind: "tel",
      label: content.keys.phoneNumber,
      placeholder: content.keys.phonePlaceholder,
      example: (draft) => phoneExample(draft.country),
      hint: content.keys.phoneHint,
      half: true,
    },
    { key: "message", kind: "area", label: content.keys.smsMessage, optional: true },
  ],
  shared: { country: "country", phone: "number", message: "message" },
  compile: (draft) =>
    compileWith(sms, {
      number: draft.number,
      message: draft.message,
      defaultCountry: draft.country,
    }),
});
