import { whatsapp } from "@quiet-render/payloads";
import { content } from "../messages";
import { compileWith, DEFAULT_COUNTRY, defineContent } from "../spec";
import { phoneExample } from "./phoneExample";

export default defineContent({
  type: "whatsapp",
  label: content.keys.typeWhatsapp,
  empty: { country: DEFAULT_COUNTRY, phone: "", text: "" },
  filePrefix: "whatsapp",
  name: (draft) => draft.phone,
  fields: [
    { key: "country", kind: "country", label: content.keys.country, half: true },
    {
      key: "phone",
      kind: "tel",
      label: content.keys.whatsappPhone,
      placeholder: content.keys.phonePlaceholder,
      example: (draft) => phoneExample(draft.country),
      hint: content.keys.phoneHint,
      half: true,
    },
    {
      key: "text",
      kind: "area",
      label: content.keys.whatsappText,
      hint: content.keys.whatsappTextHint,
      optional: true,
    },
  ],
  shared: { country: "country", phone: "phone", message: "text" },
  compile: (draft) =>
    compileWith(whatsapp, { phone: draft.phone, text: draft.text, defaultCountry: draft.country }),
});
