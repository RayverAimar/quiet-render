import { Suspense, useEffect } from "react";
import { useLocale, useT } from "../i18n/locale";
import { app } from "../i18n/messages/app";
import { UpdatePrompt } from "../pwa/UpdatePrompt";
import { APP_NAME } from "./brand";
import { NotFound } from "./NotFound";
import { useLocation } from "./router";
import { findRoute } from "./routes";
import { Shell } from "./Shell";

export function App() {
  const t = useT();
  const locale = useLocale();
  const { path } = useLocation();
  const match = findRoute(path);
  const title = match ? t(match.route.title) : t(app.keys.notFoundTitle);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  useEffect(() => {
    document.title = `${title} · ${APP_NAME}`;
  }, [title]);

  // Each route is a new page: start at its top.
  // biome-ignore lint/correctness/useExhaustiveDependencies: path is the trigger, not an input
  useEffect(() => {
    scrollTo(0, 0);
  }, [path]);

  return (
    <Shell path={path}>
      <Suspense fallback={<p className="shell__status">{t(app.keys.loading)}</p>}>
        {match ? <match.View /> : <NotFound />}
      </Suspense>
      <UpdatePrompt />
    </Shell>
  );
}
