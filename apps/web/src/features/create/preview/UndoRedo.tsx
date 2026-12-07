import { useT } from "../../../i18n/locale";
import { IconButton } from "../../../ui";
import { useEditor } from "../editor/useEditor";
import { style } from "../messages/style";

export function UndoRedo() {
  const t = useT();
  const { undo, redo, canUndo, canRedo } = useEditor();
  return (
    <div className="create-undo">
      <IconButton icon="undo" label={t(style.keys.undo)} onClick={undo} disabled={!canUndo} />
      <IconButton
        icon="redo"
        label={t(style.keys.redo)}
        tooltipAlign="end"
        onClick={redo}
        disabled={!canRedo}
      />
    </div>
  );
}
