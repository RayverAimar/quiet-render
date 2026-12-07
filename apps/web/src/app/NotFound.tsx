import { useT } from "../i18n/locale";
import { app } from "../i18n/messages/app";
import { Page } from "../ui/Page";
import { hrefFor } from "./router";

export function NotFound() {
  const t = useT();
  return (
    <Page title={t(app.keys.notFoundTitle)} lead={t(app.keys.notFoundBody)} width="narrow">
      <p>
        <a href={hrefFor("/")}>{t(app.keys.notFoundAction)}</a>
      </p>
    </Page>
  );
}
