const PLACEHOLDER = /\{\{\s*([^{}]*?)\s*\}\}/g;

/** Column names a template refers to, in order, each once. */
export function placeholdersOf(template: string): string[] {
  return [...new Set([...template.matchAll(PLACEHOLDER)].map((match) => match[1] as string))];
}

/** Names that match no column, compared without case or surrounding spaces. */
export function unknownPlaceholders(template: string, columns: readonly string[]): string[] {
  const known = new Set(columns.map(normalize));
  return placeholdersOf(template).filter((name) => !known.has(normalize(name)));
}

/** A template is usable once it names at least one column and every name it uses exists. */
export function templateReady(template: string, columns: readonly string[]): boolean {
  return placeholdersOf(template).length > 0 && unknownPlaceholders(template, columns).length === 0;
}

function normalize(name: string): string {
  return name.trim().toLocaleLowerCase();
}

/** `https://example.com/mesa/{{numero}}` with the row's `numero` cell; unknown names stay as written. */
export function fillTemplate(
  template: string,
  columns: readonly string[],
  row: readonly string[],
): string {
  const index = new Map(columns.map((column, n) => [normalize(column), n]));
  return template.replace(PLACEHOLDER, (whole, name: string) => {
    const n = index.get(normalize(name));
    return n === undefined ? whole : (row[n] ?? "").trim();
  });
}
