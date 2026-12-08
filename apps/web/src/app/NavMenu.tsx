import { useEffect, useState } from "react";
import { useT } from "../i18n/locale";
import { app } from "../i18n/messages/app";
import { IconButton, useModal } from "../ui";
import { APP_NAME } from "./brand";
import { LanguageSwitch, NavLinks } from "./nav";

/** Phones and tablets: the sections behind one button, as a full-screen list of large links. */
export function NavMenu({ path }: { readonly path: string }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const modal = useModal(open, close);

  // Following a link is the end of the menu's job.
  // biome-ignore lint/correctness/useExhaustiveDependencies: path is the trigger, not an input
  useEffect(() => {
    setOpen(false);
  }, [path]);

  return (
    <>
      <button
        type="button"
        className="shell__menu-button"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        {t(app.keys.menu)}
      </button>
      <dialog {...modal} className="shell__menu" aria-label={t(app.keys.menu)}>
        {open && (
          <>
            <div className="shell__menu-head">
              <span className="shell__menu-title">{APP_NAME}</span>
              <IconButton icon="x" label={t(app.keys.close)} tooltipAlign="end" onClick={close} />
            </div>
            <NavLinks path={path} className="shell__menu-nav" />
            <div className="shell__menu-foot">
              <LanguageSwitch />
              <p className="shell__menu-promise">{t(app.keys.promise)}</p>
            </div>
          </>
        )}
      </dialog>
    </>
  );
}
