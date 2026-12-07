import {
  DataTooLongError,
  type EncodeOptions,
  encodeText,
  getVersionCapacity,
} from "@quiet-render/encoder";
import { type Issue, text, url, type Warning } from "@quiet-render/payloads";
import type { Table } from "../csv/parse";
import { fillTemplate } from "./template";

export type ContentKind = "url" | "text";

export type ContentSource =
  | { readonly mode: "column"; readonly column: number }
  | { readonly mode: "template"; readonly template: string };

export interface Mapping {
  readonly kind: ContentKind;
  readonly source: ContentSource;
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

function build(kind: ContentKind, raw: string): Built {
  const issues = kind === "url" ? url.validate({ url: raw }) : text.validate({ text: raw });
  if (issues.length > 0) {
    return { payload: "", problems: issues.map((issue) => ({ code: "issue", issue })), notes: [] };
  }
  const { payload, warnings } =
    kind === "url" ? url.build({ url: raw }) : text.build({ text: raw });
  return {
    payload,
    problems: warnings
      .filter((warning) => warning.severity === "danger")
      .map((warning) => ({ code: "danger", warning })),
    notes: warnings.filter((warning) => warning.severity === "warn"),
  };
}

/** Whether the payload fits a version 40 symbol; byte mode is the worst case, so most need no encode. */
export function makeFitCheck(options: EncodeOptions): (payload: string) => boolean {
  const ecl = options.ecl ?? "M";
  // Two bytes of slack for the ECI header a non-ASCII payload adds.
  const sure = getVersionCapacity(40, ecl, "byte") - 2;
  const encoder = new TextEncoder();
  return (payload) => {
    if (encoder.encode(payload).length <= sure) return true;
    try {
      encodeText(payload, options);
      return true;
    } catch (error) {
      if (error instanceof DataTooLongError) return false;
      throw error;
    }
  };
}

export function analyzeRows(
  table: Table,
  mapping: Mapping,
  fits: (payload: string) => boolean,
): BatchRow[] {
  const firstSeen = new Map<string, number>();
  return table.rows.map((row, n) => {
    const number = n + 1;
    const raw = rawContent(table, row, mapping.source);
    const name = cell(row, mapping.nameColumn);
    const caption = cell(row, mapping.captionColumn) ?? "";
    if (raw === "") {
      return { number, payload: "", name, caption, problems: [{ code: "empty" }], notes: [] };
    }
    const { payload, problems, notes } = build(mapping.kind, raw);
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
