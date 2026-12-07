import { type ReactNode, useRef, useState } from "react";
import { LOCALES, type Locale } from "../i18n/define";
import { localeStore, useLocale, useT } from "../i18n/locale";
import { app } from "../i18n/messages/app";
import { Icon, PageFocusContext, SegmentedControl, Toaster } from "../ui";
import { APP_NAME, Mark } from "./brand";
import { hrefFor } from "./router";
import { navRoutes } from "./routes";
import { ThemeToggle } from "./ThemeToggle";
import "./Shell.css";

const LOCALE_OPTIONS = LOCALES.map((locale) => ({ value: locale, label: locale.toUpperCase() }));

interface ShellProps {
  readonly path: string;
  readonly children: ReactNode;
}

export function Shell({ path, children }: ShellProps) {
  const t = useT();
  const locale = useLocale();
  const main = useRef<HTMLElement>(null);
  const [firstPath] = useState(path);
  const [navigated, setNavigated] = useState(false);
  if (!navigated && path !== firstPath) setNavigated(true);

  return (
    <div className="shell">
      <button type="button" className="shell__skip" onClick={() => main.current?.focus()}>
        {t(app.keys.skipToContent)}
      </button>
      <header className="shell__bar" data-viewport-edge="top">
        <a className="shell__brand" href={hrefFor("/")}>
          <Mark />
          <span>{APP_NAME}</span>
        </a>
        <nav className="shell__nav" aria-label={t(app.keys.mainNav)} data-viewport-edge="bottom">
          <ul className="shell__links">
            {navRoutes.map(({ path: target, nav }) =>
              nav ? (
                <li key={target} className="shell__link-item">
                  <a
                    className="shell__link"
                    href={hrefFor(target)}
                    aria-current={target === path ? "page" : undefined}
                  >
                    <Icon name={nav.icon} className="shell__link-icon" />
                    {t(nav.label)}
                  </a>
                </li>
              ) : null,
            )}
          </ul>
        </nav>
        <div className="shell__tools">
          <SegmentedControl<Locale>
            label={t(app.keys.language)}
            size="sm"
            options={LOCALE_OPTIONS}
            value={locale}
            onValueChange={localeStore.set}
          />
          <ThemeToggle />
        </div>
      </header>
      <main ref={main} id="content" tabIndex={-1} className="shell__sheet">
        <PageFocusContext value={navigated}>{children}</PageFocusContext>
      </main>
      <Toaster label={t(app.keys.notifications)} page={path} />
    </div>
  );
}
