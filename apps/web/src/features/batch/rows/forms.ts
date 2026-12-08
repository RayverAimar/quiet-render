import type { ContentSpec, Draft, FieldKind, FieldSpec } from "../../../content/spec";
import vcard from "../../../content/types/vcard";
import wifi from "../../../content/types/wifi";
import { fold } from "../../../lib/fold";
import { ALIASES } from "./aliases";

export type FormKind = "wifi" | "vcard";

/** Create's own specs, so a batch row is escaped and checked exactly like a code made by hand. */
export const FORM_SPECS: Readonly<Record<FormKind, ContentSpec>> = { wifi, vcard };

/** What a form kind reads from the spreadsheet (columns) and what it fixes for every row. */
export interface FormMapping {
  readonly columns: Readonly<Record<string, number | null>>;
  readonly fixed: Draft;
}

const CHOICES: ReadonlySet<FieldKind> = new Set(["switch", "select", "country"]);

export const isChoice = (field: FieldSpec): boolean => CHOICES.has(field.kind);

const normalize = (name: string): string => fold(name.trim());

/** Fields that take their value from a cell; the rest are the same for every row. */
export function columnFields(kind: FormKind): readonly FieldSpec[] {
  return FORM_SPECS[kind].fields.filter((field) => !isChoice(field));
}

/** Each field's column by header name, a header taken by the first field that claims it. */
export function guessForm(kind: FormKind, headers: readonly string[]): FormMapping {
  const spec = FORM_SPECS[kind];
  const taken = new Set<number>();
  const columns: Record<string, number | null> = {};
  for (const field of columnFields(kind)) {
    const names = new Set([normalize(field.key), ...(ALIASES[field.key] ?? []).map(normalize)]);
    const found = headers.findIndex((header, n) => !taken.has(n) && names.has(normalize(header)));
    columns[field.key] = found >= 0 ? found : null;
    if (found >= 0) taken.add(found);
  }
  const fixed = Object.fromEntries(
    spec.fields.filter(isChoice).map((field) => [field.key, spec.empty[field.key] ?? ""]),
  );
  return { columns, fixed };
}

/** The draft Create would hold for this row. */
export function rowDraft(kind: FormKind, form: FormMapping, row: readonly string[]): Draft {
  const draft: Record<string, string | boolean> = { ...FORM_SPECS[kind].empty, ...form.fixed };
  for (const field of columnFields(kind)) {
    const column = form.columns[field.key] ?? null;
    if (column !== null) draft[field.key] = (row[column] ?? "").trim();
  }
  return draft;
}

export function rowIsBlank(kind: FormKind, form: FormMapping, row: readonly string[]): boolean {
  return columnFields(kind).every((field) => {
    const column = form.columns[field.key] ?? null;
    return column === null || (row[column] ?? "").trim() === "";
  });
}
