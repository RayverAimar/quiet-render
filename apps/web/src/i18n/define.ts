export const LOCALES = ["es", "en"] as const;
export type Locale = (typeof LOCALES)[number];

export type MessageParams = Readonly<Record<string, string | number>>;

declare const keyBrand: unique symbol;
/** `<namespace>:<key>`, only obtainable from `defineMessages`, so a typo cannot compile. */
export type MessageKey = string & { readonly [keyBrand]: true };

export interface Messages<K extends string = string> {
  readonly namespace: string;
  readonly dict: Readonly<Record<Locale, Readonly<Record<K, string>>>>;
  readonly keys: Readonly<Record<K, MessageKey>>;
}

const registry = new Map<string, Messages>();

/**
 * Both locales must define the same keys; the namespace is the feature folder or a core group.
 * A group joins the catalog when its module loads, so a route's copy ships with its chunk: any
 * key reaches code only through the group that defines it, so it is always registered in time.
 */
export function defineMessages<K extends string>(
  namespace: string,
  dict: Record<Locale, Record<K, string>>,
): Messages<K> {
  const keys = {} as Record<K, MessageKey>;
  for (const key of Object.keys(dict.es) as K[]) keys[key] = `${namespace}:${key}` as MessageKey;
  const group = { namespace, dict, keys };
  registry.set(namespace, group);
  return group;
}

export function registeredText(locale: Locale, key: MessageKey): string | undefined {
  const split = key.indexOf(":");
  const group = registry.get(key.slice(0, split));
  return group?.dict[locale][key.slice(split + 1)];
}

const PLACEHOLDER = /\{(\w+)\}/g;

export function placeholders(template: string): string[] {
  return [...template.matchAll(PLACEHOLDER)].map((match) => match[1] as string).sort();
}

export const INTL_TAG: Readonly<Record<Locale, string>> = { es: "es-PE", en: "en" };

const numberFormats = new Map<Locale, Intl.NumberFormat>();

export function formatNumber(locale: Locale, value: number): string {
  let format = numberFormats.get(locale);
  if (!format) {
    format = new Intl.NumberFormat(INTL_TAG[locale], { maximumFractionDigits: 2 });
    numberFormats.set(locale, format);
  }
  return format.format(value);
}

export function formatPercent(locale: Locale, ratio: number): string {
  return new Intl.NumberFormat(INTL_TAG[locale], { style: "percent" }).format(ratio);
}

/** A date, or the range from `date` to `end`, as the locale writes it. */
export function formatDate(
  locale: Locale,
  date: Date | number,
  options: Intl.DateTimeFormatOptions,
  end?: Date,
): string {
  const format = new Intl.DateTimeFormat(INTL_TAG[locale], options);
  return end ? format.formatRange(date, end) : format.format(date);
}

export function formatList(locale: Locale, items: readonly string[]): string {
  return new Intl.ListFormat(INTL_TAG[locale], { type: "conjunction" }).format(items);
}

export function formatMessage(locale: Locale, template: string, params?: MessageParams): string {
  if (!params) return template;
  return template.replace(PLACEHOLDER, (whole, name: string) => {
    const value = params[name];
    if (value === undefined) return whole;
    return typeof value === "number" ? formatNumber(locale, value) : value;
  });
}
