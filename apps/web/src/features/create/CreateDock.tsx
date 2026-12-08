import type { RefObject } from "react";
import { useT } from "../../i18n/locale";
import { Button, IconButton } from "../../ui";
import { DownloadButton, type ExportChoice } from "./export/ExportControls";
import { exporting } from "./messages/export";
import { style } from "./messages/style";
import { PinnedCode } from "./preview/PinnedCode";

interface CreateDockProps {
  readonly choice: ExportChoice;
  readonly stage: RefObject<HTMLElement | null>;
  readonly onStyle: () => void;
  readonly onOptions: () => void;
  readonly onAcknowledgeFirst: () => void;
}

/** Phones: the bar at the bottom with the style, the download and its options. */
export function CreateDock({
  choice,
  stage,
  onStyle,
  onOptions,
  onAcknowledgeFirst,
}: CreateDockProps) {
  const t = useT();
  return (
    <div className="create__dock" data-viewport-edge="bottom">
      <PinnedCode stage={stage} />
      <Button variant="secondary" size="lg" icon="sliders" onClick={onStyle}>
        {t(style.keys.style)}
      </Button>
      <DownloadButton
        {...choice}
        explainOnTap
        onAcknowledgeFirst={onAcknowledgeFirst}
        short
        className="create__dock-download"
      />
      <IconButton
        icon="chevron-up"
        label={t(exporting.keys.options)}
        tooltipSide="top"
        tooltipAlign="end"
        className="create__dock-options"
        onClick={onOptions}
      />
    </div>
  );
}
