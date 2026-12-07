import type { ReactNode } from "react";
import { useT } from "../../../i18n/locale";
import { app } from "../../../i18n/messages/app";
import { DESKTOP, useMediaQuery } from "../../../lib/useMediaQuery";
import { Sheet, SidePanel } from "../../../ui";
import messages from "../messages";
import { type StyleTab, StyleTabs } from "./StyleTabs";

interface StylePanelProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly tab: StyleTab;
  readonly onTabChange: (tab: StyleTab) => void;
  /** Shown above the tabs in the phone sheet, which covers the page's own preview. */
  readonly glance: ReactNode;
}

/** The style controls: a column beside the work on wide screens, a bottom sheet on a phone. */
export function StylePanel({ open, onClose, tab, onTabChange, glance }: StylePanelProps) {
  const t = useT();
  const desktop = useMediaQuery(DESKTOP);
  const tabs = <StyleTabs value={tab} onValueChange={onTabChange} />;
  const title = t(messages.keys.customize);
  if (desktop) {
    return (
      <div className="create__style">
        <SidePanel title={title}>{tabs}</SidePanel>
      </div>
    );
  }
  return (
    <Sheet open={open} onClose={onClose} title={title} closeLabel={t(app.keys.close)} fill>
      <div className="style-sheet">
        <div className="style-sheet__glance">{glance}</div>
        {tabs}
      </div>
    </Sheet>
  );
}
