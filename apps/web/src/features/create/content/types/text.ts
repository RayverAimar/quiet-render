import { text } from "@quiet-render/payloads";
import { content } from "../../messages/content";
import { compileWith, defineContent } from "../spec";

export default defineContent({
  type: "text",
  label: content.keys.typeText,
  empty: { text: "" },
  name: (draft) => draft.text,
  fields: [
    {
      key: "text",
      kind: "area",
      label: content.keys.textLabel,
      placeholder: content.keys.textPlaceholder,
    },
  ],
  compile: (draft) => compileWith(text, { text: draft.text }),
});
