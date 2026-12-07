import type { ContentCodec, Issue, Warning } from "@quiet-render/payloads";
import type { MessageKey } from "../../../i18n/define";

export const CONTENT_TYPES = [
  "url",
  "text",
  "wifi",
  "whatsapp",
  "vcard",
  "email",
  "sms",
  "phone",
  "geo",
  "event",
] as const;
export type ContentType = (typeof CONTENT_TYPES)[number];

/** What the person typed, as the form holds it: text for inputs, booleans for switches. */
export type Draft = Readonly<Record<string, string | boolean>>;

export type FieldKind =
  | "text"
  | "area"
  | "url"
  | "tel"
  | "email"
  | "password"
  | "decimal"
  | "date"
  | "time"
  | "switch"
  | "select"
  | "country";

// The key is its own parameter: `keyof D` would make specs invariant in their draft.
export interface FieldSpec<D extends Draft = Draft, K extends string = keyof D & string> {
  readonly key: K;
  readonly kind: FieldKind;
  readonly label: MessageKey;
  readonly placeholder?: MessageKey;
  readonly hint?: MessageKey;
  readonly options?: readonly { readonly value: string; readonly label: MessageKey }[];
  /** Shares its row with the next half field on wide forms. */
  readonly half?: boolean;
  /** The code builds without it; the form says so. */
  readonly optional?: true;
  readonly autoComplete?: string;
  when?(draft: D): boolean;
  /** Other fields this value sets as it is typed, such as the numbers a pasted map link holds. */
  fills?(value: string): Partial<D> | undefined;
  /** What the app, rather than the codec, finds wrong with this value. */
  problem?(value: string): MessageKey | undefined;
}

export interface Compiled {
  readonly payload: string;
  /** Fields are draft keys, or `payload` for the whole result. */
  readonly issues: readonly Issue[];
  readonly warnings: readonly Warning[];
}

export interface ContentSpec<D extends Draft = Draft, K extends string = keyof D & string> {
  readonly type: ContentType;
  readonly label: MessageKey;
  readonly empty: D;
  readonly fields: readonly FieldSpec<D, K>[];
  compile(draft: D): Compiled;
  /** What this content is about, for file names and screen readers. Never a secret. */
  name(draft: D): string;
  /** Leads the file name when the name alone would not say what the file is ("wifi Casa"). */
  readonly filePrefix?: string;
}

/** Keeps the draft's keys checked where a type is defined; method parameters let it widen. */
export function defineContent<D extends Draft>(spec: ContentSpec<D>): ContentSpec {
  return spec;
}

/** The title the export file is named after. */
export function fileTitle(spec: ContentSpec, draft: Draft): string {
  const name = spec.name(draft);
  return spec.filePrefix ? `${spec.filePrefix} ${name}` : name;
}

/** Validates and builds with a codec, renaming engine field paths to draft keys. */
export function compileWith<I>(
  codec: ContentCodec<string, I>,
  input: I,
  rename: (field: string) => string = (field) => field,
): Compiled {
  const issues = codec.validate(input);
  if (issues.length > 0) {
    return {
      payload: "",
      issues: issues.map((issue) => ({ ...issue, field: rename(issue.field) })),
      warnings: [],
    };
  }
  const { payload, warnings } = codec.build(input);
  return {
    payload,
    issues: [],
    warnings: warnings.map((warning) => ({ ...warning, field: rename(warning.field) })),
  };
}

export const DEFAULT_COUNTRY = "PE";
