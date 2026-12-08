import { THRESHOLDS } from "@quiet-render/check";
import { useT } from "../../../i18n/locale";
import { Button } from "../../../ui";
import { useEditor } from "../editor/useEditor";
import { style as messages } from "../messages/style";
import { withHighContrast, worstContrast } from "./contrast";

/** One tap to more contrast, offered only while the colours are faint enough to fail somewhere. */
export function ContrastBoost() {
  const t = useT();
  const { design, change } = useEditor();
  if (worstContrast(design) >= THRESHOLDS.contrastWarning) return null;
  return (
    <div className="style-action">
      <Button icon="wand" onClick={() => change(withHighContrast)}>
        {t(messages.keys.raiseContrast)}
      </Button>
      <p className="style-note">{t(messages.keys.raiseContrastHint)}</p>
    </div>
  );
}
