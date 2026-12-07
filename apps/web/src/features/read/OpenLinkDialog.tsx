import { useT } from "../../i18n/locale";
import { Button, Dialog } from "../../ui";
import type { HiddenFinding, Level, Link } from "./analyze";
import { Findings } from "./Findings";
import messages from "./messages";

interface OpenLinkDialogProps {
  readonly link: Link;
  readonly hidden: readonly HiddenFinding[];
  readonly level: Level;
  readonly open: boolean;
  readonly onClose: () => void;
}

/** The last stop before a link opens: the exact address and what we found in it. */
export function OpenLinkDialog({ link, hidden, level, open, onClose }: OpenLinkDialogProps) {
  const t = useT();
  const { keys } = messages;
  const go = () => {
    window.open(link.href, "_blank", "noopener,noreferrer");
    onClose();
  };
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t(keys.openTitle)}
      closeLabel={t(keys.close)}
      actions={
        <>
          <Button onClick={onClose}>{t(keys.cancel)}</Button>
          <Button variant="primary" icon="link" onClick={go}>
            {t(level === "clear" ? keys.openConfirmClear : keys.openConfirm)}
          </Button>
        </>
      }
    >
      <div className="read-open">
        <p className="read-open__lead">{t(keys.openLead)}</p>
        <dl className="read-open__facts">
          <dt>{t(keys.openHost)}</dt>
          <dd className="read-open__host">{link.host}</dd>
          <dt>{t(keys.openAddress)}</dt>
          <dd className="read-open__href">{link.href}</dd>
        </dl>
        <Findings hidden={hidden} link={link} />
      </div>
    </Dialog>
  );
}
