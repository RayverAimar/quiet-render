import { useCallback, useState } from "react";
import { useT } from "../../i18n/locale";
import { Button } from "../../ui";
import { DisplayMode } from "./DisplayMode";
import messages from "./messages";

interface ShowToScanProps {
  /** The rendered code; without one the button is off. */
  readonly svg: string | undefined;
  readonly alt: string;
  /** Why there is no code to show, said on the button that is off. */
  readonly disabledReason?: string | undefined;
  readonly className?: string;
}

/** Opens the code alone on the whole screen, for another phone to scan. */
export function ShowToScan({ svg, alt, disabledReason, className }: ShowToScanProps) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  return (
    <>
      <Button
        variant="soft"
        size="sm"
        icon="expand"
        className={className}
        disabled={!svg && !disabledReason}
        disabledReason={disabledReason}
        onClick={() => setOpen(true)}
      >
        {t(messages.keys.open)}
      </Button>
      {svg && <DisplayMode open={open} onClose={close} svg={svg} alt={alt} />}
    </>
  );
}
