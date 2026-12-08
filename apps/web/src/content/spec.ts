import {
  COUNTRY_PLANS,
  type ContentCodec,
  type Issue,
  type Params,
  type Warning,
} from "@quiet-render/payloads";
import type { MessageKey } from "../i18n/define";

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
  | "timezone"
  | "country";

// The key is its own parameter: `keyof D` would make specs invariant in their draft.
export interface FieldSpec<D extends Draft = Draft, K extends string = keyof D & string> {
  readonly key: K;
  readonly kind: FieldKind;
  readonly label: MessageKey;
  readonly placeholder?: MessageKey;
  /** A placeholder that follows the draft, such as a number in the chosen country's format. */
  example?(draft: D): string | undefined;
  readonly hint?: MessageKey;
  /** A hint that follows the draft, in place of `hint`. */
  hintFor?(draft: D): { readonly key: MessageKey; readonly params?: Params } | undefined;
  readonly options?: readonly { readonly value: string; readonly label: MessageKey }[];
  /** Shares its row with the next half field. */
  readonly half?: boolean;
  /** The code builds without it, so the form leaves it unmarked. */
  readonly optional?: true;
  /** Required only while this holds, as an end time once there is an end date. */
  requiredWhen?(draft: D): boolean;
  /** One of the fields sharing this rule is enough; it names the rule, as "Name or company". */
  readonly either?: MessageKey;
  /** Folded behind the form's "More details" until opened or filled. */
  readonly more?: true;
  readonly autoComplete?: string;
  when?(draft: D): boolean;
  /** Other fields this value sets as it is typed, such as the numbers a pasted map link holds. */
  fills?(value: string, draft: D): Partial<D> | undefined;
  /** What the app, rather than the codec, finds wrong with this value. */
  problem?(value: string): MessageKey | undefined;
  /** A value still being typed, whose problem waits until the person leaves the field. */
  typing?(value: string): boolean;
  /** Another content type this value belongs to, as an email address pasted as a link. */
  suggest?(value: string): Suggestion | undefined;
}

export interface Suggestion {
  readonly type: ContentType;
  readonly draft: Draft;
  readonly message: MessageKey;
  readonly action: MessageKey;
}

/** Values that mean the same in related types and follow the person between them. */
export type SharedValue = "country" | "phone" | "message";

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
  /** Names the fold that holds the `more` fields. */
  readonly moreLabel?: MessageKey;
  readonly shared?: Partial<Record<SharedValue, K>>;
}

/** Keeps the draft's keys checked where a type is defined; method parameters let it widen. */
export function defineContent<D extends Draft>(spec: ContentSpec<D>): ContentSpec {
  return spec;
}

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

const FALLBACK_COUNTRY = "PE";

// Where the device is says more about its phone numbers than the language it is set to:
// Spanish browsers often say es-ES in Lima or Mexico City.
const ZONE_COUNTRIES: Readonly<Record<string, string>> = {
  "America/Lima": "PE",
  "America/La_Paz": "BO",
  "America/Santiago": "CL",
  "America/Punta_Arenas": "CL",
  "Pacific/Easter": "CL",
  "America/Bogota": "CO",
  "America/Guayaquil": "EC",
  "Pacific/Galapagos": "EC",
  "America/Asuncion": "PY",
  "America/Montevideo": "UY",
  "America/Caracas": "VE",
  "Europe/Madrid": "ES",
  "Atlantic/Canary": "ES",
  "Africa/Ceuta": "ES",
  "Europe/London": "GB",
  "America/Toronto": "CA",
  "America/Vancouver": "CA",
  "America/Edmonton": "CA",
  "America/Winnipeg": "CA",
  "America/Halifax": "CA",
  "America/St_Johns": "CA",
  "America/Regina": "CA",
};
const ZONE_PREFIXES: readonly (readonly [string, string])[] = [
  ["America/Argentina/", "AR"],
  ["America/Indiana/", "US"],
  ["America/Kentucky/", "US"],
  ["America/North_Dakota/", "US"],
];
const MEXICO =
  /^America\/(?:Mexico_City|Cancun|Merida|Monterrey|Matamoros|Chihuahua|Ciudad_Juarez|Ojinaga|Mazatlan|Bahia_Banderas|Hermosillo|Tijuana)$/;
const BRAZIL =
  /^America\/(?:Sao_Paulo|Manaus|Fortaleza|Recife|Bahia|Belem|Cuiaba|Campo_Grande|Porto_Velho|Rio_Branco|Boa_Vista|Maceio|Araguaina|Santarem|Noronha)$/;
const UNITED_STATES =
  /^(?:America\/(?:New_York|Chicago|Denver|Los_Angeles|Phoenix|Anchorage|Detroit|Boise)|Pacific\/Honolulu)$/;

function zoneCountry(zone: string): string | undefined {
  if (MEXICO.test(zone)) return "MX";
  if (BRAZIL.test(zone)) return "BR";
  if (UNITED_STATES.test(zone)) return "US";
  return ZONE_COUNTRIES[zone] ?? ZONE_PREFIXES.find(([prefix]) => zone.startsWith(prefix))?.[1];
}

/** The timeZone value for a time that each phone reads in its own zone. */
export const FLOATING_ZONE = "floating";

export function deviceZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return "";
  }
}

function parseLocale(tag: string): Intl.Locale | undefined {
  try {
    return new Intl.Locale(tag);
  } catch {
    return undefined;
  }
}

/** The phone country this device points at: its locale's region, else its time zone, else Peru. */
export function deviceCountry(
  languages: readonly string[] = globalThis.navigator?.languages ?? [],
  zone: string = deviceZone(),
): string {
  const region = languages.map(parseLocale).find((locale) => locale !== undefined)?.region;
  if (region && region in COUNTRY_PLANS) return region;
  const fromZone = zoneCountry(zone);
  return fromZone && fromZone in COUNTRY_PLANS ? fromZone : FALLBACK_COUNTRY;
}

export const DEFAULT_COUNTRY = deviceCountry();
