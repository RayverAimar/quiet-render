import { LOCALES, type Locale } from "../i18n/define";
import { localeStore, useLocale, useT } from "../i18n/locale";
import { app } from "../i18n/messages/app";
import { SegmentedControl } from "../ui";
import { hrefFor } from "./router";
import { navRoutes } from "./routes";

// Each language in its own name, so a reader of either finds theirs.
const LOCALE_NAMES: Readonly<Record<Locale, string>> = { es: "Español", en: "English" };

const LOCALE_OPTIONS = LOCALES.map((locale) => ({ value: locale, label: LOCALE_NAMES[locale] }));

export function LanguageSwitch() {
  const t = useT();
  const locale = useLocale();
  return (
    <SegmentedControl<Locale>
      label={t(app.keys.language)}
      size="sm"
      options={LOCALE_OPTIONS}
      value={locale}
      onValueChange={localeStore.set}
    />
  );
}

/** The sections as links, the current one marked; the bar and the phone menu share it. */
export function NavLinks({
  path,
  className,
}: {
  readonly path: string;
  readonly className: string;
}) {
  const t = useT();
  return (
    <nav className={className} aria-label={t(app.keys.mainNav)}>
      <ul className={`${className}-list`}>
        {navRoutes.map(({ path: target, nav }) =>
          nav ? (
            <li key={target}>
              <a
                className={`${className}-link`}
                href={hrefFor(target)}
                aria-current={target === path ? "page" : undefined}
              >
                {t(nav.label)}
              </a>
            </li>
          ) : null,
        )}
      </ul>
    </nav>
  );
}
