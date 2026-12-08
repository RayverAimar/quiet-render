import {
  formatMessage,
  type Locale,
  type MessageKey,
  type MessageParams,
  registeredText,
} from "./define";

export interface Translate {
  (key: MessageKey, params?: MessageParams): string;
  readonly locale: Locale;
}

export function translator(locale: Locale): Translate {
  const translate = (key: MessageKey, params?: MessageParams): string =>
    formatMessage(locale, registeredText(locale, key) ?? key, params);
  return Object.assign(translate, { locale });
}

/** A count in words; Spanish and English both take the singular for exactly one. */
export function plural(
  t: Translate,
  count: number,
  one: MessageKey,
  other: MessageKey,
  params?: MessageParams,
): string {
  return t(count === 1 ? one : other, { ...params, count });
}
