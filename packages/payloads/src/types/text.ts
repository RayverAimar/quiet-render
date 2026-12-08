import { defineCodec } from "../core/codec";
import { issue, warning } from "../core/codes";
import { checkText } from "../core/text";
import { isActionPayload, textFindings } from "../safety/actions";

export interface TextInput {
  text: string;
}

export const text = defineCodec<"text", TextInput>(
  "text",
  (input) => {
    const findings = checkText("text", input.text, true);
    if (input.text.trim() === "") findings.issues.push(issue("text", "required"));
    if (isActionPayload(input.text)) {
      findings.warnings.push(warning("text", "text.interpreted_as_other_type"));
    }
    findings.warnings.push(...textFindings("text", input.text));
    return { payload: input.text, ...findings };
  },
  (payload) => ({ text: payload }),
);
