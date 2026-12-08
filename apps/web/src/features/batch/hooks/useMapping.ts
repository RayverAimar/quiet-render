import { type Campaign, NO_CAMPAIGN } from "@quiet-render/payloads";
import { useState } from "react";
import type { Dataset, Table } from "../csv/parse";
import type { ContentKind, ContentSource, Mapping } from "../rows/analyze";
import { type FormKind, guessForm } from "../rows/forms";

const LINK_LIKE = /^(https?:\/\/|www\.)\S+$|^[\w-]+(\.[\w-]+)+(\/\S*)?$/i;

/** The first column whose first cell looks like a link, or the first column. */
function guessMapping(table: Table): Mapping {
  const first = table.rows[0] ?? [];
  const link = first.findIndex((value) => LINK_LIKE.test(value.trim()));
  return {
    kind: link >= 0 ? "url" : "text",
    source: { mode: "column", column: Math.max(0, link) },
    campaign: NO_CAMPAIGN,
    form: guessForm("wifi", table.columns),
    nameColumn: null,
    captionColumn: null,
  };
}

/** Link for a template that reads as a link once its placeholders are filled, else plain text. */
function guessTemplateKind(template: string): ContentKind {
  return LINK_LIKE.test(template.trim().replaceAll(/\{\{[^}]*\}\}/g, "1")) ? "url" : "text";
}

const isForm = (kind: ContentKind): kind is FormKind => kind === "wifi" || kind === "vcard";

export interface MappingEditor {
  readonly mapping: Mapping;
  setKind(kind: ContentKind): void;
  setSource(source: ContentSource): void;
  setCampaign(campaign: Campaign): void;
  setColumn(field: string, column: number | null): void;
  setFixed(field: string, value: string | boolean): void;
  setNameColumn(column: number | null): void;
  setCaptionColumn(column: number | null): void;
}

/** The mapping for `table`, built from `dataset`; another dataset starts from a fresh guess. */
export function useMapping(table: Table, dataset: Dataset): MappingEditor {
  const [state, setState] = useState(() => ({
    dataset,
    mapping: guessMapping(table),
    kindChosen: false,
  }));
  const fresh = state.dataset !== dataset;
  const mapping = fresh ? guessMapping(table) : state.mapping;
  if (fresh) setState({ dataset, mapping, kindChosen: false });
  const update = (patch: Partial<Mapping>) =>
    setState((current) => ({ ...current, mapping: { ...current.mapping, ...patch } }));
  return {
    mapping,
    setKind: (kind) =>
      setState((current) => ({
        ...current,
        kindChosen: true,
        mapping: {
          ...current.mapping,
          kind,
          ...(isForm(kind) && { form: guessForm(kind, table.columns) }),
        },
      })),
    setSource: (source) =>
      setState((current) => {
        const guess = !current.kindChosen && source.mode === "template" && source.template !== "";
        const kind = guess ? guessTemplateKind(source.template) : current.mapping.kind;
        return { ...current, mapping: { ...current.mapping, source, kind } };
      }),
    setCampaign: (campaign) => update({ campaign }),
    setColumn: (field, column) =>
      setState((current) => {
        const { form } = current.mapping;
        return {
          ...current,
          mapping: {
            ...current.mapping,
            form: { ...form, columns: { ...form.columns, [field]: column } },
          },
        };
      }),
    setFixed: (field, value) =>
      setState((current) => {
        const { form } = current.mapping;
        return {
          ...current,
          mapping: {
            ...current.mapping,
            form: { ...form, fixed: { ...form.fixed, [field]: value } },
          },
        };
      }),
    setNameColumn: (nameColumn) => update({ nameColumn }),
    setCaptionColumn: (captionColumn) => update({ captionColumn }),
  };
}
