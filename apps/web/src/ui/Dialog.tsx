import { type ReactNode, useId } from "react";
import { cx } from "../lib/cx";
import { IconButton } from "./IconButton";
import { useModal, usePresence } from "./useModal";
import "./Dialog.css";

export interface OverlayProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly title: string;
  /** Names the close button. */
  readonly closeLabel: string;
  readonly children: ReactNode;
}

interface OverlayFrameProps extends OverlayProps {
  readonly variant: "dialog" | "sheet";
  readonly actions?: ReactNode;
  /** Takes its full height whatever the content, so switching what it shows moves nothing. */
  readonly fill?: boolean;
}

export function OverlayFrame({
  open,
  onClose,
  title,
  closeLabel,
  variant,
  actions,
  fill = false,
  children,
}: OverlayFrameProps) {
  const modal = useModal(open, onClose);
  const present = usePresence(open, modal.ref);
  const titleId = useId();
  return (
    <dialog
      {...modal}
      className={cx("ui-overlay", `ui-overlay--${variant}`, fill && "ui-overlay--fill")}
      aria-labelledby={titleId}
    >
      <div className="ui-overlay__surface">
        <header className="ui-overlay__header">
          <h2 id={titleId} className="ui-overlay__title">
            {title}
          </h2>
          <IconButton icon="x" label={closeLabel} tooltipAlign="end" onClick={onClose} />
        </header>
        <div className="ui-overlay__body">{present && children}</div>
        {present && actions && <footer className="ui-overlay__actions">{actions}</footer>}
      </div>
    </dialog>
  );
}

interface DialogProps extends OverlayProps {
  /** Buttons, the primary one last. */
  readonly actions?: ReactNode;
}

export function Dialog(props: DialogProps) {
  return <OverlayFrame {...props} variant="dialog" />;
}
