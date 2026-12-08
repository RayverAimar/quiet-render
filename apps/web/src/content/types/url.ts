import { url } from "@quiet-render/payloads";
import { content } from "../messages";
import { compileWith, defineContent, type Suggestion } from "../spec";

const EMAIL = /^(?:mailto:)?[^\s@/]+@[^\s@/]+\.[^\s@/]+$/i;
const PHONE = /^(?:tel:)?\+?[\d\s().-]{6,}$/i;

/** An email address or a phone number pasted as a link opens nothing; its own type does. */
function suggest(value: string): Suggestion | undefined {
  const text = value.trim();
  if (EMAIL.test(text)) {
    return {
      type: "email",
      draft: { to: text.replace(/^mailto:/i, "") },
      message: content.keys.looksEmail,
      action: content.keys.makeEmail,
    };
  }
  if (PHONE.test(text) && /\d{6}/.test(text.replace(/\D/g, ""))) {
    return {
      type: "phone",
      draft: { number: text.replace(/^tel:/i, "") },
      message: content.keys.looksPhone,
      action: content.keys.makeCall,
    };
  }
  return undefined;
}

export default defineContent({
  type: "url",
  label: content.keys.typeUrl,
  empty: {
    url: "",
    utmSource: "",
    utmMedium: "",
    utmCampaign: "",
    utmTerm: "",
    utmContent: "",
  },
  name: (draft) => draft.url,
  moreLabel: content.keys.campaignMore,
  fields: [
    {
      key: "url",
      kind: "url",
      label: content.keys.urlLabel,
      placeholder: content.keys.urlPlaceholder,
      hint: content.keys.urlHint,
      suggest,
    },
    {
      key: "utmSource",
      kind: "text",
      label: content.keys.campaignSource,
      hint: content.keys.campaignHint,
      optional: true,
      more: true,
      autoComplete: "off",
    },
    {
      key: "utmMedium",
      kind: "text",
      label: content.keys.campaignMedium,
      optional: true,
      more: true,
      autoComplete: "off",
    },
    {
      key: "utmCampaign",
      kind: "text",
      label: content.keys.campaignName,
      optional: true,
      more: true,
      autoComplete: "off",
    },
    {
      key: "utmTerm",
      kind: "text",
      label: content.keys.campaignTerm,
      optional: true,
      more: true,
      autoComplete: "off",
    },
    {
      key: "utmContent",
      kind: "text",
      label: content.keys.campaignContent,
      optional: true,
      more: true,
      autoComplete: "off",
    },
  ],
  compile(draft) {
    const compiled = compileWith(url, {
      url: draft.url,
      campaign: {
        source: draft.utmSource,
        medium: draft.utmMedium,
        campaign: draft.utmCampaign,
        term: draft.utmTerm,
        content: draft.utmContent,
      },
    });
    // The field already shows the link as typed; saying https:// was added only adds noise.
    const warnings = compiled.warnings.filter((warning) => warning.code !== "url.scheme_added");
    return { ...compiled, warnings };
  },
});
