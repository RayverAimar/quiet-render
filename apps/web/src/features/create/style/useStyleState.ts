import type { Design, PresetId } from "@quiet-render/render";
import { useMemo } from "react";
import { useT } from "../../../i18n/locale";
import { useEditor } from "../editor/useEditor";
import { useUndoToast } from "../editor/useUndoToast";
import { style as messages } from "../messages/style";
import { useBasePreset } from "./basePreset";
import { changedParts, type StylePart } from "./parts";
import { localizedPresets, PRESET_LABELS, type Presets, resetToPreset } from "./presets";

export interface StyleState {
  readonly presets: Presets;
  readonly baseName: string;
  readonly base: Design;
  readonly look: PresetId | undefined;
  readonly custom: boolean;
  readonly exact: boolean;
  readonly changed: ReadonlySet<StylePart>;
  /** Back to the template as it comes; the logo stays. */
  readonly reset: () => void;
}

export function useStyleState(): StyleState {
  const t = useT();
  const { design, change } = useEditor();
  const undoToast = useUndoToast();
  const presets = useMemo(() => localizedPresets(t), [t]);
  const { base: id, look, custom, exact } = useBasePreset(design, presets);
  const base = presets[id];
  const changed = useMemo(() => changedParts(design, base), [design, base]);
  const baseName = t(PRESET_LABELS[id]);
  return {
    presets,
    baseName,
    base,
    look,
    custom,
    exact,
    changed,
    reset: () => {
      change((current) => resetToPreset(current, base));
      undoToast(t(messages.keys.resetDone, { name: baseName }), "look");
    },
  };
}
