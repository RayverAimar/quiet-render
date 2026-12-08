import { type ReactNode, useId } from "react";
import { cx } from "../lib/cx";
import { Button } from "./Button";
import { IconButton } from "./IconButton";
import { revealField } from "./reveal";
import { useModal } from "./useModal";
import { usePresence } from "./usePresence";
import "./Dialog.css";

export interface OverlayProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly title: string;
  readonly closeLabel: string;
  readonly children: ReactNode;
  /** Shows the close button as a labelled pill, for an overlay one finishes rather than dismisses. */
  readonly closeAsText?: boolean;
}

interface OverlayFrameProps extends OverlayProps {
  readonly variant: "dialog" | "sheet";
  readonly actions?: ReactNode;
  /** Takes its full height whatever the content, so switching what it shows moves nothing. */
  readonly fill?: boolean;
  /** Stays in view above a sheet, e.g. the code being styled; the sheet then takes the rest. */
  readonly peek?: ReactNode;
  /** Controls beside the title, before the close button in reading and tab order. */
  readonly tools?: ReactNode;
}

export function OverlayFrame({
  open,
  onClose,
  title,
  closeLabel,
  variant,
  actions,
  fill = false,
  peek,
  tools,
  closeAsText = false,
  children,
}: OverlayFrameProps) {
  const modal = useModal(open, onClose);
  const present = usePresence(open, modal.ref);
  const titleId = useId();
  return (
    <dialog
      {...modal}
      className={cx(
        "ui-overlay",
        `ui-overlay--${variant}`,
        fill && "ui-overlay--fill",
        peek !== undefined && "ui-overlay--peek",
      )}
      aria-labelledby={titleId}
      onFocus={revealField}
    >
      {peek !== undefined && <div className="ui-overlay__peek">{present && peek}</div>}
      <div className="ui-overlay__surface">
        <header className="ui-overlay__header">
          <h2 id={titleId} className="ui-overlay__title">
            {title}
          </h2>
          {tools && <div className="ui-overlay__tools">{tools}</div>}
          {closeAsText ? (
            <Button variant="secondary" onClick={onClose}>
              {closeLabel}
            </Button>
          ) : (
            <IconButton icon="x" label={closeLabel} tooltipAlign="end" onClick={onClose} />
          )}
        </header>
        <div className="ui-overlay__body" data-focus-start>
          {present && children}
        </div>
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
