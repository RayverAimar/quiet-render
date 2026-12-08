import { type KeyboardEvent, useRef } from "react";
import { isTypeaheadKey, typeahead } from "./listboxKeys";

const TYPEAHEAD_MS = 600;

/**
 * Letters typed in quick succession as one query. Returns `undefined` for a key that is not
 * typeahead, else the option the query points at from `from` (`found` is `undefined` on a miss).
 */
export function useTypeahead(
  labels: readonly string[],
): (event: KeyboardEvent, from: number) => { readonly found: number | undefined } | undefined {
  const typed = useRef({ query: "", at: 0 });
  return (event, from) => {
    const modified = event.ctrlKey || event.metaKey || event.altKey;
    if (!isTypeaheadKey(event.key, modified)) return undefined;
    const fresh = event.timeStamp - typed.current.at > TYPEAHEAD_MS;
    const query = (fresh ? "" : typed.current.query) + event.key;
    typed.current = { query, at: event.timeStamp };
    return { found: typeahead(labels, from, query) };
  };
}
