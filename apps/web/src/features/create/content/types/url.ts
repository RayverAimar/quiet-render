import { url } from "@quiet-render/payloads";
import { content } from "../../messages/content";
import { compileWith, defineContent } from "../spec";

export default defineContent({
  type: "url",
  label: content.keys.typeUrl,
  empty: { url: "" },
  name: (draft) => draft.url,
  fields: [
    {
      key: "url",
      kind: "url",
      label: content.keys.urlLabel,
      placeholder: content.keys.urlPlaceholder,
      hint: content.keys.urlHint,
    },
  ],
  compile: (draft) => compileWith(url, { url: draft.url }),
});
