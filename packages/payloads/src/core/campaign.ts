/** The utm_* parameters added to a web link. */
export interface Campaign {
  readonly source: string;
  readonly medium: string;
  readonly campaign: string;
  readonly term: string;
  readonly content: string;
}

export const NO_CAMPAIGN: Campaign = {
  source: "",
  medium: "",
  campaign: "",
  term: "",
  content: "",
};

const PARAMS = [
  ["source", "utm_source"],
  ["medium", "utm_medium"],
  ["campaign", "utm_campaign"],
  ["term", "utm_term"],
  ["content", "utm_content"],
] as const satisfies readonly (readonly [keyof Campaign, string])[];

function nameOf(pair: string): string {
  const raw = pair.split("=")[0] ?? "";
  try {
    return decodeURIComponent(raw).toLowerCase();
  } catch {
    return raw.toLowerCase();
  }
}

/** `url` with the filled utm_* parameters added; a parameter the link already has stays as it is. */
export function withCampaign(url: string, campaign: Campaign): string {
  if (!/^https?:\/\//i.test(url)) return url;
  const added = PARAMS.flatMap(([key, name]) => {
    const value = campaign[key].trim();
    return value === "" ? [] : [[name, value] as const];
  });
  if (added.length === 0) return url;
  const hashAt = url.indexOf("#");
  const fragment = hashAt < 0 ? "" : url.slice(hashAt);
  const rest = hashAt < 0 ? url : url.slice(0, hashAt);
  const queryAt = rest.indexOf("?");
  const path = queryAt < 0 ? rest : rest.slice(0, queryAt);
  const query = queryAt < 0 ? "" : rest.slice(queryAt + 1);
  const present = new Set(query.split("&").map(nameOf));
  const fresh = added
    .filter(([name]) => !present.has(name))
    .map(([name, value]) => `${name}=${encodeURIComponent(value)}`);
  if (fresh.length === 0) return url;
  return `${path}?${[query, ...fresh].filter((part) => part !== "").join("&")}${fragment}`;
}
