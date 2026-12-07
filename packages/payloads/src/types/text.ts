import { defineCodec } from "../core/codec";
import { issue, warning } from "../core/codes";
import { checkText } from "../core/text";

export interface TextInput {
  text: string;
}

// Scanners act on these prefixes instead of showing plain text.
const ACTIONABLE_PREFIX =
  /^(?:https?:\/\/|www\.|wifi:|begin:vcard|begin:vcalendar|begin:vevent|mailto:|matmsg:|smsto:|sms:|mmsto:|tel:|geo:|mecard:)/i;

export const text = defineCodec<"text", TextInput>(
  "text",
  (input) => {
    const findings = checkText("text", input.text, true);
    if (input.text.trim() === "") findings.issues.push(issue("text", "required"));
    if (ACTIONABLE_PREFIX.test(input.text.trim())) {
      findings.warnings.push(warning("text", "text.interpreted_as_other_type"));
    }
    return { payload: input.text, ...findings };
  },
  (payload) => ({ text: payload }),
);
