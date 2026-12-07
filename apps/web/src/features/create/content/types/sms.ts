import { sms } from "@quiet-render/payloads";
import { content } from "../../messages/content";
import { compileWith, DEFAULT_COUNTRY, defineContent } from "../spec";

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
      half: true,
    },
    { key: "message", kind: "area", label: content.keys.smsMessage, optional: true },
  ],
  compile: (draft) =>
    compileWith(sms, {
      number: draft.number,
      message: draft.message,
      defaultCountry: draft.country,
    }),
});
