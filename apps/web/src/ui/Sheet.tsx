import type { ReactNode } from "react";
import { OverlayFrame, type OverlayProps } from "./Dialog";
import "./Sheet.css";

/** Modal sheet that rises from the bottom edge; the phone counterpart of `SidePanel`. */
export function Sheet(props: OverlayProps & { readonly fill?: boolean }) {
  return <OverlayFrame {...props} variant="sheet" />;
}

interface SidePanelProps {
  readonly title: string;
  readonly children: ReactNode;
}

/** A column that stays beside the work on wide screens. It does not trap focus. */
export function SidePanel({ title, children }: SidePanelProps) {
  return (
    <aside className="ui-side-panel" aria-label={title}>
      <h2 className="ui-side-panel__title">{title}</h2>
      <div className="ui-side-panel__body">{children}</div>
    </aside>
  );
}
