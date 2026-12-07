import { defineCodec } from "../core/codec";
import { issue, warning } from "../core/codes";
import { checkText } from "../core/text";
import { analyzeUrl, hasScheme } from "../safety/url";

export interface UrlInput {
  url: string;
}

const RAW_SAFE = /^[\x21-\x7e]*$/;

export const url = defineCodec<"url", UrlInput>(
  "url",
  (input) => {
    const { issues } = checkText("url", input.url.trim(), false);
    if (input.url.trim() === "") {
      return { payload: "", issues: [issue("url", "required")], warnings: [] };
    }
    const { normalized, findings } = analyzeUrl(input.url);
    const warnings = findings.filter(
      (f) => f.code !== "url.unparseable" && f.code !== "url.dangerous_scheme",
    );
    if (normalized === null) issues.push(issue("url", "url.invalid"));
    else if (findings.some((f) => f.code === "url.dangerous_scheme")) {
      issues.push(issue("url", "url.dangerous_scheme"));
    }
    let payload = normalized ?? "";
    // Spaces and non-ASCII are not valid in a URI; WHATWG serialization percent-encodes them and
    // shows IDN hosts as xn--, which scanners display and open consistently.
    if (normalized !== null && !RAW_SAFE.test(normalized)) {
      payload = new URL(normalized).href;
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
