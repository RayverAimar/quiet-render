import { useT } from "../../../i18n/locale";
import { Button, IconButton, Notice } from "../../../ui";
import shareMessages from "../../share/messages";
import type { Arrival } from "./useArrival";
import "./preview.css";

interface ArrivalNoticeProps {
  readonly arrival: Arrival;
  readonly onDismiss: () => void;
}

/** Says where the design came from and offers the way back, until the person acts on it. */
export function ArrivalNotice({ arrival, onDismiss }: ArrivalNoticeProps) {
  const t = useT();
  const undo = () => {
    onDismiss();
    arrival.undo();
  };
  return (
    <div className="create-arrival" role="status">
      <Notice tone="info">{t(arrival.notice)}</Notice>
      <div className="create-arrival__actions">
        <Button size="sm" icon="undo" onClick={undo}>
          {t(shareMessages.keys.undo)}
        </Button>
        <IconButton icon="x" label={t(shareMessages.keys.dismiss)} onClick={onDismiss} />
      </div>
    </div>
  );
}
