import { fold } from "../lib/fold";

const PAGE = 10;

/** Where the active option moves for a navigation key, or `undefined` if the key does not move it. */
export function moveActive(key: string, active: number, count: number): number | undefined {
  if (count === 0) return undefined;
  const last = count - 1;
  switch (key) {
    case "ArrowDown":
      return Math.min(last, active + 1);
    case "ArrowUp":
      return Math.max(0, active - 1);
    case "Home":
      return 0;
    case "End":
      return last;
    case "PageDown":
      return Math.min(last, active + PAGE);
    case "PageUp":
      return Math.max(0, active - PAGE);
    default:
      return undefined;
  }
}

// From the option after `active`, wrapping, so the same letter again steps to the next match.
export function typeahead(
  labels: readonly string[],
  active: number,
  query: string,
): number | undefined {
  const wanted = fold(query);
  if (wanted === "") return undefined;
  const repeated = [...wanted].every((char) => char === wanted[0]);
  const needle = repeated ? (wanted[0] as string) : wanted;
  // A longer query keeps the current option while it still matches; a new letter moves on.
  const start = repeated ? active + 1 : active;
  for (let step = 0; step < labels.length; step++) {
    const index = (((start + step) % labels.length) + labels.length) % labels.length;
    if (fold(labels[index] ?? "").startsWith(needle)) return index;
  }
  return undefined;
}

/** A key that types into the type-ahead buffer: one printable character, no shortcut modifier. */
export function isTypeaheadKey(key: string, modified: boolean): boolean {
  return !modified && [...key].length === 1 && key !== " ";
}

/** The options whose label holds every word of `query`, ignoring case and accents, in list order. */
export function filterOptions(labels: readonly string[], query: string): number[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  const indices = labels.map((_, index) => index);
  if (words.length === 0) return indices;
  return indices.filter((index) => {
    const label = fold(labels[index] ?? "");
    return words.every((word) => label.includes(word));
  });
}

export type SearchKeyAction =
  | { readonly kind: "move"; readonly to: number }
  | { readonly kind: "choose" }
  | { readonly kind: "close" };

/**
 * What a key does in the filter field above a list of `count` matches: the list keys still move
 * through it, Home and End included, while every other key edits the text.
 */
export function searchKey(key: string, active: number, count: number): SearchKeyAction | undefined {
  if (key === "Escape") return { kind: "close" };
  if (key === "Enter") return count > 0 ? { kind: "choose" } : undefined;
  const to = moveActive(key, active, count);
  return to === undefined ? undefined : { kind: "move", to };
}
