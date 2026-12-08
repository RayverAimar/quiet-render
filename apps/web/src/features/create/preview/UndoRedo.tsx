import { useT } from "../../../i18n/locale";
import { cx } from "../../../lib/cx";
import { Button } from "../../../ui";
import { useEditor } from "../editor/useEditor";
import { style } from "../messages/style";
import "./preview.css";

const APPLE = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.userAgent);
const UNDO_KEYS = APPLE ? "Meta+Z" : "Control+Z";
const REDO_KEYS = APPLE ? "Shift+Meta+Z" : "Control+Y";

interface UndoRedoProps {
  /** Stays in place, off, when there is nothing to undo, so the person learns where it lives. */
  readonly always?: boolean;
  readonly className?: string;
}

/** "Undo" and "Redo" in words, next to the edits they take back. */
export function UndoRedo({ always = false, className }: UndoRedoProps) {
  const t = useT();
  const { undo, redo, canUndo, canRedo } = useEditor();
  if (!always && !canUndo && !canRedo) return null;
  return (
    <div className={cx("create-undo", className)}>
      <Button
        variant="ghost"
        size="sm"
        icon="undo"
        aria-keyshortcuts={UNDO_KEYS}
        tooltipSide="bottom"
        disabledReason={canUndo ? undefined : t(style.keys.nothingToUndo)}
        onClick={undo}
      >
        {t(style.keys.undo)}
      </Button>
      <Button
        variant="ghost"
        size="sm"
        icon="redo"
        aria-keyshortcuts={REDO_KEYS}
        tooltipSide="bottom"
        tooltipAlign="end"
        disabledReason={canRedo ? undefined : t(style.keys.nothingToRedo)}
        onClick={redo}
      >
        {t(style.keys.redo)}
      </Button>
    </div>
  );
}
