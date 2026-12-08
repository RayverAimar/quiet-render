import { type EncodeOptions, fitsLargest } from "@quiet-render/encoder";
import { type Campaign, type Issue, text, url, type Warning } from "@quiet-render/payloads";
import type { Table } from "../csv/parse";
import { FORM_SPECS, type FormKind, type FormMapping, rowDraft, rowIsBlank } from "./forms";
import { fillTemplate } from "./template";

export type ContentKind = "url" | "text" | FormKind;

export type ContentSource =
  | { readonly mode: "column"; readonly column: number }
  | { readonly mode: "template"; readonly template: string };

export interface Mapping {
  readonly kind: ContentKind;
  readonly source: ContentSource;
  /** Added to every link; a `utm_` parameter a link already has is kept. */
  readonly campaign: Campaign;
  /** Columns and fixed choices of the wifi and contact kinds. */
  readonly form: FormMapping;
  /** Column whose cell names the file; `null` numbers the files. */
  readonly nameColumn: number | null;
  /** Column printed under each code on the label sheet; `null` prints none. */
  readonly captionColumn: number | null;
}

export type RowProblem =
  | { readonly code: "empty" }
  | { readonly code: "too_long" }
  | { readonly code: "duplicate"; readonly of: number }
  | { readonly code: "issue"; readonly issue: Issue }
  | { readonly code: "danger"; readonly warning: Warning };

export interface BatchRow {
  /** Row number as the person sees it in the spreadsheet's data, from 1. */
  readonly number: number;
  readonly payload: string;
  readonly name: string | undefined;
  readonly caption: string;
  /** Any problem skips the row. */
  readonly problems: readonly RowProblem[];
  /** Cautions that do not skip the row, such as a plain http:// link or a link shortener. */
  readonly notes: readonly Warning[];
}

function cell(row: readonly string[], column: number | null): string | undefined {
  return column === null ? undefined : (row[column] ?? "").trim();
}

function rawContent(table: Table, row: readonly string[], source: ContentSource): string {
  return source.mode === "column"
    ? (row[source.column] ?? "").trim()
    : fillTemplate(source.template, table.columns, row).trim();
}

interface Built {
  readonly payload: string;
  readonly problems: RowProblem[];
  readonly notes: Warning[];
}

function fromCodec(
  issues: readonly Issue[],
  built: () => { payload: string; warnings: readonly Warning[] },
): Built {
  if (issues.length > 0) {
    return { payload: "", problems: issues.map((issue) => ({ code: "issue", issue })), notes: [] };
  }
  const { payload, warnings } = built();
  return {
    payload,
    problems: warnings
      .filter((warning) => warning.severity === "danger")
      .map((warning) => ({ code: "danger", warning })),
    notes: warnings.filter((warning) => warning.severity === "warn"),
  };
}

function buildText(mapping: Mapping, raw: string): Built {
  if (mapping.kind === "url") {
    const input = { url: raw, campaign: mapping.campaign };
    return fromCodec(url.validate(input), () => url.build(input));
  }
  return fromCodec(text.validate({ text: raw }), () => text.build({ text: raw }));
}

function buildForm(kind: FormKind, mapping: Mapping, row: readonly string[]): Built {
  const { issues, payload, warnings } = FORM_SPECS[kind].compile(rowDraft(kind, mapping.form, row));
  return fromCodec(issues, () => ({ payload, warnings }));
}

export function makeFitCheck(options: EncodeOptions): (payload: string) => boolean {
  return (payload) => fitsLargest(payload, options);
}

export function analyzeRows(
  table: Table,
  mapping: Mapping,
  fits: (payload: string) => boolean,
): BatchRow[] {
  const firstSeen = new Map<string, number>();
  return table.rows.map((row, n) => {
    const number = n + 1;
    const { kind } = mapping;
    const form = kind === "wifi" || kind === "vcard" ? kind : undefined;
    const raw = form ? "" : rawContent(table, row, mapping.source);
    const blank = form ? rowIsBlank(form, mapping.form, row) : raw === "";
    const name = cell(row, mapping.nameColumn);
    const caption = cell(row, mapping.captionColumn) ?? "";
    if (blank) {
      return { number, payload: "", name, caption, problems: [{ code: "empty" }], notes: [] };
    }
    const { payload, problems, notes } = form
      ? buildForm(form, mapping, row)
      : buildText(mapping, raw);
    if (payload !== "") {
      const first = firstSeen.get(payload);
      if (first === undefined) firstSeen.set(payload, number);
      else problems.push({ code: "duplicate", of: first });
      if (!fits(payload)) problems.push({ code: "too_long" });
    }
    return { number, payload, name, caption, problems, notes };
  });
}

type SampleRole = "first" | "last" | "longest";

export interface Sample {
  readonly role: SampleRole;
  readonly row: BatchRow;
}

/** The rows the scan check samples: first, last and longest of those that will be generated. */
export function sampleRows(rows: readonly BatchRow[]): Sample[] {
  const good = rows.filter((row) => row.problems.length === 0);
  const first = good[0];
  const last = good.at(-1);
  if (!first || !last) return [];
  const longest = good.reduce((long, row) =>
    row.payload.length > long.payload.length ? row : long,
  );
  const samples: Sample[] = [];
  for (const [role, row] of [
    ["first", first],
    ["last", last],
    ["longest", longest],
  ] as const) {
    if (!samples.some((sample) => sample.row === row)) samples.push({ role, row });
  }
  return samples;
}
