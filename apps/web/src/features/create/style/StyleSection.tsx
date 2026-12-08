import { useId } from "react";
import { useT } from "../../../i18n/locale";
import { Button, Collapse } from "../../../ui";
import { style as messages } from "../messages/style";
import { UndoRedo } from "../preview/UndoRedo";
import { PartPanel } from "./PartPanel";
import { PART_LABELS, type StylePart } from "./parts";
import { StylePills } from "./StylePills";
import { type StyleState, useStyleState } from "./useStyleState";
import "./style.css";

interface StyleSectionProps {
  readonly open: StylePart | undefined;
  readonly onOpenChange: (part: StylePart | undefined) => void;
}

/** Wide screens: the layers as pills under the form, each opening its panel just below them. */
export function StyleSection({ open, onOpenChange }: StyleSectionProps) {
  const t = useT();
  const titleId = useId();
  const panelId = useId();
  const state = useStyleState();
  return (
    <section className="create-style" aria-labelledby={titleId}>
      <div className="create-style__head">
        <h2 id={titleId} className="create-question">
          {t(messages.keys.style)}
        </h2>
        <UndoRedo always />
      </div>
      <StyleStatus {...state} />
      <StylePills
        {...state}
        open={open}
        panelId={panelId}
        onToggle={(part) => onOpenChange(open === part ? undefined : part)}
      />
      <Collapse open={open !== undefined}>
        {open && (
          <section
            id={panelId}
            className="create-panel"
            aria-label={t(PART_LABELS[open])}
            data-toast-avoid
          >
            <div key={open} className="create-panel__body">
              <header className="create-panel__head">
                <h3 className="create-panel__title">{t(PART_LABELS[open])}</h3>
                <Button variant="secondary" onClick={() => onOpenChange(undefined)}>
                  {t(messages.keys.done)}
                </Button>
              </header>
              <PartPanel part={open} />
            </div>
          </section>
        )}
      </Collapse>
    </section>
  );
}

/** "Classic, as it comes", or what the design was based on with the way back. */
export function StyleStatus({
  baseName,
  custom,
  exact,
  reset,
}: Pick<StyleState, "baseName" | "custom" | "exact" | "reset">) {
  const t = useT();
  return (
    <p className="create-style__status" aria-live="polite">
      {custom ? (
        <>
          {t(messages.keys.customBased, { name: baseName })}
          <button type="button" className="create-link-button" onClick={reset}>
            {t(messages.keys.reset)}
          </button>
        </>
      ) : exact ? (
        t(messages.keys.asItComes, { name: baseName })
      ) : (
        baseName
      )}
    </p>
  );
}
