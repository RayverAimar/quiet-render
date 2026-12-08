import { CAUTION_ORDER, type CautionCode, type Issue, type Warning } from "@quiet-render/payloads";
import type { MessageKey } from "../i18n/define";
import type { ContentSpec, Draft, FieldSpec } from "./spec";

/** A field, or an either/or rule, that still stops the code. */
interface Missing {
  readonly key: string;
  readonly label: MessageKey;
}

export interface Content {
  /** The text to encode; empty while the form is empty or invalid. */
  readonly payload: string;
  /** Empty until the person starts the form; then every problem, an empty field's as `required`. */
  readonly issues: readonly Issue[];
  readonly warnings: readonly Warning[];
  /** Something still stops the code, shown or not. */
  readonly incomplete: boolean;
  /** What is still empty and stops the code: a field, or a rule such as "Name or company". */
  readonly missing: readonly Missing[];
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

const CHOICES: ReadonlySet<FieldSpec["kind"]> = new Set([
  "switch",
  "select",
  "timezone",
  "country",
]);

function filled(value: string | boolean | undefined): boolean {
  return typeof value === "string" && value.trim() !== "";
}

/** How the form marks a field: required, part of an either/or rule, or nothing when optional. */
export function requirement(field: FieldSpec, draft: Draft): "required" | MessageKey | undefined {
  if (CHOICES.has(field.kind)) return undefined;
  if (field.either) return field.either;
  if (field.requiredWhen) return field.requiredWhen(draft) ? "required" : undefined;
  return field.optional ? undefined : "required";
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
  const missing = new Map<MessageKey, Missing>();
  for (const { field } of shown) {
    const spec = empty.get(field);
    const label = spec?.either ?? spec?.label;
    if (spec && label && !missing.has(label)) missing.set(label, { key: spec.key, label });
  }
  return {
    payload,
    warnings,
    issues: shown,
    incomplete: issues.length > 0,
    missing: [...missing.values()],
    refused: issues.some((issue) => issue.code === "payment_payload_refused"),
  };
}

export function hasDanger(content: Content): boolean {
  return content.warnings.some((warning) => warning.severity === "danger");
}

/** The caution that names the content in the verdict, when nothing in it is dangerous. */
export function firstCaution(content: Content): CautionCode | undefined {
  const codes = new Set(content.warnings.map((warning) => warning.code));
  return CAUTION_ORDER.find((code) => codes.has(code));
}
