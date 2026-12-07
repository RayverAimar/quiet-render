import { useId } from "react";
import { useT } from "../../i18n/locale";
import { TOUCH, useMediaQuery } from "../../lib/useMediaQuery";
import { useObjectUrl } from "../../lib/useObjectUrl";
import { useModal } from "../../ui/useModal";
import messages from "./messages";
import { useFullscreen } from "./useFullscreen";
import { useWakeLock } from "./useWakeLock";
import "./display.css";

interface DisplayModeProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly svg: string;
  readonly alt: string;
}

/** The code alone on a white plate, as large as the screen allows, for another phone's camera. */
export function DisplayMode({ open, onClose, svg, alt }: DisplayModeProps) {
  const t = useT();
  const titleId = useId();
  const src = useObjectUrl(open ? svg : undefined);
  const modal = useModal(open, onClose);
  useFullscreen(open, onClose);
  useWakeLock(open);
  const touch = useMediaQuery(TOUCH);
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: Escape and the exit button are the keyboard path
    <dialog
      ref={modal.ref}
      onCancel={modal.onCancel}
      onClick={onClose}
      className="display"
      aria-labelledby={titleId}
    >
      <h2 id={titleId} className="display__title">
        {t(messages.keys.title)}
      </h2>
      <div className="display__plate">
        {src && <img className="display__code" src={src} alt={alt} />}
      </div>
      <div className="display__hints">
        <p>{t(messages.keys.brightness)}</p>
        <button type="button" className="display__exit" onClick={onClose}>
          {t(touch ? messages.keys.exitTouch : messages.keys.exit)}
        </button>
      </div>
    </dialog>
  );
}
