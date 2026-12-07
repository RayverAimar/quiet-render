import { useState } from "react";
import type { Dataset, Table } from "../csv/parse";
import type { ContentKind, ContentSource, Mapping } from "../rows/analyze";

const LINK_LIKE = /^(https?:\/\/|www\.)\S+$|^[\w-]+(\.[\w-]+)+(\/\S*)?$/i;

/** The first column whose first cell looks like a link, or the first column. */
function guessMapping(table: Table): Mapping {
  const first = table.rows[0] ?? [];
  const link = first.findIndex((value) => LINK_LIKE.test(value.trim()));
  return {
    kind: link >= 0 ? "url" : "text",
    source: { mode: "column", column: Math.max(0, link) },
    nameColumn: null,
    captionColumn: null,
  };
}

export interface MappingEditor {
  readonly mapping: Mapping;
  setKind(kind: ContentKind): void;
  setSource(source: ContentSource): void;
  setNameColumn(column: number | null): void;
  setCaptionColumn(column: number | null): void;
}

/** The mapping for `table`, built from `dataset`; another dataset starts from a fresh guess. */
export function useMapping(table: Table, dataset: Dataset): MappingEditor {
  const [state, setState] = useState(() => ({ dataset, mapping: guessMapping(table) }));
  const fresh = state.dataset !== dataset;
  const mapping = fresh ? guessMapping(table) : state.mapping;
  if (fresh) setState({ dataset, mapping });
  const update = (patch: Partial<Mapping>) =>
    setState((current) => ({ ...current, mapping: { ...current.mapping, ...patch } }));
  return {
    mapping,
    setKind: (kind) => update({ kind }),
    setSource: (source) => update({ source }),
    setNameColumn: (nameColumn) => update({ nameColumn }),
    setCaptionColumn: (captionColumn) => update({ captionColumn }),
  };
}
