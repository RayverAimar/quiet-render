import { useT } from "../../../i18n/locale";
import { showToast } from "../../../ui";
import { style } from "../messages/style";
import { useEditor } from "./useEditor";

/** Says what an edit did, with the undo one tap away. */
export function useUndoToast(): (message: string, key: string) => void {
  const t = useT();
  const { undo } = useEditor();
  return (message, key) =>
    showToast({ message, action: { label: t(style.keys.undo), run: undo }, undoable: true, key });
}
