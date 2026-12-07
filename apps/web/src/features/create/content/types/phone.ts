import { phone } from "@quiet-render/payloads";
import { content } from "../../messages/content";
import { compileWith, DEFAULT_COUNTRY, defineContent } from "../spec";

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
      half: true,
    },
  ],
  compile: (draft) => compileWith(phone, { number: draft.number, defaultCountry: draft.country }),
});
