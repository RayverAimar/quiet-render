import { useT } from "../i18n/locale";
import { app } from "../i18n/messages/app";
import { Button, Page } from "../ui";
import { hrefFor } from "./router";

export function NotFound() {
  const t = useT();
  return (
    <Page title={t(app.keys.notFoundTitle)} lead={t(app.keys.notFoundBody)} width="narrow">
      <div>
        <Button icon="qr" onClick={() => location.assign(hrefFor("/"))}>
          {t(app.keys.notFoundAction)}
        </Button>
      </div>
    </Page>
  );
}
