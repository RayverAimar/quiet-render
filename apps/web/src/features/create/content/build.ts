import type { Issue, Warning } from "@quiet-render/payloads";
import type { ContentSpec, Draft, FieldSpec } from "./spec";

export interface Content {
  /** The text to encode; empty while the form is empty or invalid. */
  readonly payload: string;
  /** Empty until the person starts the form; then every problem, an empty field's as `required`. */
  readonly issues: readonly Issue[];
  readonly warnings: readonly Warning[];
  /** Something still stops the code, shown or not. */
  readonly incomplete: boolean;
  /** The empty fields that still stop the code. */
  readonly missing: readonly FieldSpec[];
  /** The result would be a payment QR, which the app never makes. */
  readonly refused: boolean;
}

const EMPTY_CONTENT: Content = {
  payload: "",
  issues: [],
  warnings: [],
  incomplete: false,
  missing: [],
  refused: false,
};

const CHOICES: ReadonlySet<FieldSpec["kind"]> = new Set(["switch", "select", "country"]);

function filled(value: string | boolean | undefined): boolean {
  return typeof value === "string" && value.trim() !== "";
}

export function visibleFields(spec: ContentSpec, draft: Draft): readonly FieldSpec[] {
  return spec.fields.filter((field) => field.when?.(draft) ?? true);
}

/** Nothing typed yet: choices such as the country or a switch do not count as content. */
export function isBlank(spec: ContentSpec, draft: Draft): boolean {
  return spec.fields.every((field) => CHOICES.has(field.kind) || !filled(draft[field.key]));
}

export function buildContent(spec: ContentSpec, draft: Draft): Content {
  if (isBlank(spec, draft)) return EMPTY_CONTENT;
  const { payload, issues, warnings } = spec.compile(draft);
  const empty = new Map(
    visibleFields(spec, draft)
      .filter((field) => !CHOICES.has(field.kind) && !filled(draft[field.key]))
      .map((field) => [field.key, field]),
  );
  const shown = issues.map((issue) =>
    empty.has(issue.field) && !issue.code.endsWith("required")
      ? { field: issue.field, code: "required" as const }
      : issue,
  );
  const missing = new Set(shown.flatMap(({ field }) => empty.get(field) ?? []));
  return {
    payload,
    warnings,
    issues: shown,
    incomplete: issues.length > 0,
    missing: [...missing],
    refused: issues.some((issue) => issue.code === "payment_payload_refused"),
  };
}

export function hasDanger(content: Content): boolean {
  return content.warnings.some((warning) => warning.severity === "danger");
}
