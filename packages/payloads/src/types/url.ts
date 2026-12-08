import { type Campaign, withCampaign } from "../core/campaign";
import { defineCodec } from "../core/codec";
import { issue, warning } from "../core/codes";
import { checkText } from "../core/text";
import { dialsServiceCode } from "../safety/actions";
import { analyzeUrl, encodeUrl, hasScheme, type UrlAnalysis } from "../safety/url";

export interface UrlInput {
  url: string;
  /** utm_* parameters added to a web link before it is judged and encoded. */
  campaign?: Campaign;
}

function analyzeTagged(raw: string, campaign: Campaign | undefined): UrlAnalysis {
  const typed = analyzeUrl(raw);
  const tagged = typed.normalized && campaign && withCampaign(typed.normalized, campaign);
  if (!tagged || tagged === typed.normalized) return typed;
  const added = typed.findings.filter((f) => f.code === "url.scheme_added");
  const final = analyzeUrl(tagged);
  return { normalized: final.normalized, findings: [...added, ...final.findings] };
}

export const url = defineCodec<"url", UrlInput>(
  "url",
  (input) => {
    const { issues } = checkText("url", input.url.trim(), false);
    if (input.url.trim() === "") {
      return { payload: "", issues: [issue("url", "required")], warnings: [] };
    }
    const { normalized, findings } = analyzeTagged(input.url, input.campaign);
    const warnings = findings.filter(
      (f) => f.code !== "url.unparseable" && f.code !== "url.dangerous_scheme",
    );
    if (dialsServiceCode(input.url)) warnings.push(warning("url", "phone.service_code"));
    if (normalized === null) issues.push(issue("url", "url.invalid"));
    else if (findings.some((f) => f.code === "url.dangerous_scheme")) {
      issues.push(issue("url", "url.dangerous_scheme"));
    }
    // Spaces and non-ASCII are not valid in a URI; WHATWG serialization percent-encodes them and
    // shows IDN hosts as xn--, which scanners display and open consistently.
    const payload = normalized === null ? "" : encodeUrl(normalized);
    const reencoded = payload.toLowerCase() !== (normalized ?? "").toLowerCase();
    // A resolved backslash already has its own, louder warning.
    if (reencoded && !findings.some((f) => f.code === "url.backslash")) {
      warnings.push(warning("url", "url.reencoded"));
    }
    return { payload, issues, warnings };
  },
  (payload) => {
    const value = payload.trim();
    if (!hasScheme(value) || !/^[a-z][a-z0-9+.-]*:\/\//i.test(value)) return null;
    return URL.canParse(value) ? { url: value } : null;
  },
);
