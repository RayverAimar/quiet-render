import { type ReactNode, useRef, useState } from "react";
import { useT } from "../i18n/locale";
import { app } from "../i18n/messages/app";
import { PageFocusContext, Toaster, useShortWindow } from "../ui";
import { APP_NAME, Mark } from "./brand";
import { useFocusKeeper } from "./focusKeeper";
import { NavMenu } from "./NavMenu";
import { LanguageSwitch, NavLinks } from "./nav";
import { hrefFor } from "./router";
import { ThemeToggle } from "./ThemeToggle";
import "./Shell.css";

interface ShellProps {
  readonly path: string;
  readonly children: ReactNode;
}

export function Shell({ path, children }: ShellProps) {
  const t = useT();
  const main = useRef<HTMLElement>(null);
  useFocusKeeper();
  const bar = useRef<HTMLElement>(null);
  useShortWindow(bar);
  const [firstPath] = useState(path);
  const [navigated, setNavigated] = useState(false);
  if (!navigated && path !== firstPath) setNavigated(true);

  return (
    <div className="shell">
      <button type="button" className="shell__skip" onClick={() => main.current?.focus()}>
        {t(app.keys.skipToContent)}
      </button>
      <header ref={bar} className="shell__bar" data-viewport-edge="top">
        <div className="shell__bar-inner">
          <a className="shell__brand" href={hrefFor("/")}>
            <Mark />
            <span>{APP_NAME}</span>
          </a>
          <NavLinks path={path} className="shell__nav" />
          <div className="shell__tools">
            <div className="shell__language">
              <LanguageSwitch />
            </div>
            <ThemeToggle />
            <NavMenu path={path} />
          </div>
        </div>
      </header>
      <main ref={main} id="content" tabIndex={-1} className="shell__main">
        <PageFocusContext value={navigated}>{children}</PageFocusContext>
      </main>
      <Toaster label={t(app.keys.notifications)} page={path} />
    </div>
  );
}
