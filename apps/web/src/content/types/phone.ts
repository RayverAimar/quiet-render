import { phone } from "@quiet-render/payloads";
import { content } from "../messages";
import { compileWith, DEFAULT_COUNTRY, defineContent } from "../spec";
import { phoneExample } from "./phoneExample";

export default defineContent({
  type: "phone",
  label: content.keys.typePhone,
  empty: { country: DEFAULT_COUNTRY, number: "" },
  filePrefix: "tel",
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
  ],
  shared: { country: "country", phone: "number" },
  compile: (draft) => compileWith(phone, { number: draft.number, defaultCountry: draft.country }),
});
