import { useMemo } from "react";
import { createPersistentStore, useStore } from "../lib/store";
import { type Translate, translator } from "./catalog";
import { LOCALES, type Locale } from "./define";

function parseLocale(raw: string | null): Locale | undefined {
  return LOCALES.find((locale) => locale === raw);
}

function detectLocale(languages: readonly string[]): Locale {
  for (const language of languages) {
    const match = parseLocale(language.toLowerCase().split("-")[0] ?? null);
    if (match) return match;
  }
  return "en";
}

export const localeStore = createPersistentStore<Locale>("quiet-render:locale", parseLocale, () =>
  detectLocale(typeof navigator === "undefined" ? [] : navigator.languages),
);

export function useLocale(): Locale {
  return useStore(localeStore);
}

export function useT(): Translate {
  const locale = useLocale();
  return useMemo(() => translator(locale), [locale]);
}
