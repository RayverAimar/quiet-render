import { useCallback, useState } from "react";
import { useT } from "../../i18n/locale";
import { IconButton } from "../../ui";
import { DisplayMode } from "./DisplayMode";
import messages from "./messages";

interface ShowToScanProps {
  /** The rendered code; without one the button is disabled. */
  readonly svg: string | undefined;
  readonly alt: string;
}

export function ShowToScan({ svg, alt }: ShowToScanProps) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  return (
    <>
      <IconButton
        icon="expand"
        label={t(messages.keys.open)}
        tooltipAlign="end"
        disabled={!svg}
        onClick={() => setOpen(true)}
      />
      {svg && <DisplayMode open={open} onClose={close} svg={svg} alt={alt} />}
    </>
  );
}
