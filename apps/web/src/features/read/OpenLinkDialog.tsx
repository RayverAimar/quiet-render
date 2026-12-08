import { useT } from "../../i18n/locale";
import { app } from "../../i18n/messages/app";
import { Button, Dialog } from "../../ui";
import type { HiddenFinding, Link } from "./analyze";
import { Findings } from "./Findings";
import { HostName } from "./HostName";
import messages from "./messages";

interface OpenLinkDialogProps {
  readonly link: Link;
  readonly hidden: readonly HiddenFinding[];
  readonly open: boolean;
  readonly onClose: () => void;
}

export function openLink(link: Link): void {
  window.open(link.href, "_blank", "noopener,noreferrer");
}

/** The last stop before a link opens: the exact address and what we found in it. */
export function OpenLinkDialog({ link, hidden, open, onClose }: OpenLinkDialogProps) {
  const t = useT();
  const { keys } = messages;
  const go = () => {
    openLink(link);
    onClose();
  };
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t(keys.openTitle)}
      closeLabel={t(app.keys.close)}
      actions={
        <>
          <Button onClick={onClose}>{t(app.keys.cancel)}</Button>
          <Button variant="primary" icon="link" onClick={go}>
            {t(keys.openConfirm)}
          </Button>
        </>
      }
    >
      <div className="read-open">
        <p className="read-open__lead">{t(keys.openLead)}</p>
        <dl className="read-open__facts">
          <dt>{t(keys.openHost)}</dt>
          <dd className="read-open__host">
            <HostName host={link.displayHost} />
          </dd>
          <dt>{t(keys.openAddress)}</dt>
          <dd className="read-open__href">{link.href}</dd>
        </dl>
        <Findings hidden={hidden} link={link} />
      </div>
    </Dialog>
  );
}
