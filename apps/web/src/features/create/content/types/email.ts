import { email } from "@quiet-render/payloads";
import { content } from "../../messages/content";
import { compileWith, defineContent } from "../spec";

function addresses(list: string): string[] {
  return list
    .split(/[,;\s]+/)
    .map((address) => address.trim())
    .filter(Boolean);
}

export default defineContent({
  type: "email",
  label: content.keys.typeEmail,
  empty: { to: "", cc: "", subject: "", body: "" },
  filePrefix: "email",
  name: (draft) => draft.to,
  fields: [
    {
      key: "to",
      kind: "email",
      label: content.keys.emailTo,
      placeholder: content.keys.emailPlaceholder,
    },
    {
      key: "cc",
      kind: "text",
      label: content.keys.emailCc,
      hint: content.keys.emailCcHint,
      optional: true,
    },
    { key: "subject", kind: "text", label: content.keys.emailSubject, optional: true },
    { key: "body", kind: "area", label: content.keys.emailBody, optional: true },
  ],
  compile: (draft) =>
    compileWith(
      email,
      { to: draft.to, cc: addresses(draft.cc), subject: draft.subject, body: draft.body },
      (field) => (field.startsWith("cc.") ? "cc" : field),
    ),
});
