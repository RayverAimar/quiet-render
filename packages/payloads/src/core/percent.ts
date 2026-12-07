export function decodePercent(value: string, plusAsSpace = false): string | null {
  try {
    return decodeURIComponent(plusAsSpace ? value.replace(/\+/g, " ") : value);
  } catch {
    return null;
  }
}

export function parseQuery(query: string, plusAsSpace: boolean): Map<string, string> | null {
  const params = new Map<string, string>();
  for (const pair of query.split("&")) {
    if (pair === "") continue;
    const eq = pair.indexOf("=");
    const key = decodePercent(eq < 0 ? pair : pair.slice(0, eq), plusAsSpace);
    const value = decodePercent(eq < 0 ? "" : pair.slice(eq + 1), plusAsSpace);
    if (key === null || value === null) return null;
    params.set(key.toLowerCase(), value);
  }
  return params;
}
