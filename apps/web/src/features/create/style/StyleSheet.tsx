import { type ReactNode, useMemo } from "react";
import { useT } from "../../../i18n/locale";
import { Sheet, Tabs } from "../../../ui";
import { style as messages } from "../messages/style";
import { UndoRedo } from "../preview/UndoRedo";
import { PartPanel } from "./PartPanel";
import { PART_LABELS, STYLE_PARTS, type StylePart } from "./parts";
import { StyleStatus } from "./StyleSection";
import { useStyleState } from "./useStyleState";
import "./style.css";

interface StyleSheetProps {
  readonly part: StylePart | undefined;
  readonly onPartChange: (part: StylePart | undefined) => void;
  /** The code and its verdict, kept in view above the sheet. */
  readonly peek: ReactNode;
}

/** Phones: the same layers as tabs in a sheet over the lower half, the code still in sight above. */
export function StyleSheet({ part, onPartChange, peek }: StyleSheetProps) {
  const t = useT();
  const state = useStyleState();
  const tabs = useMemo(() => STYLE_PARTS.map((id) => ({ id, label: t(PART_LABELS[id]) })), [t]);
  return (
    <Sheet
      open={part !== undefined}
      onClose={() => onPartChange(undefined)}
      title={t(messages.keys.style)}
      closeLabel={t(messages.keys.done)}
      closeAsText
      peek={peek}
      tools={<UndoRedo always />}
    >
      <div className="style-sheet">
        <div className="style-sheet__head">
          <StyleStatus {...state} />
        </div>
        <Tabs
          label={t(messages.keys.parts)}
          tabs={tabs}
          value={part ?? "look"}
          onValueChange={onPartChange}
        >
          {(active) => (
            <div key={active} className="create-panel__body">
              <PartPanel part={active} />
            </div>
          )}
        </Tabs>
      </div>
    </Sheet>
  );
}
