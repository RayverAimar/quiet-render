import type { Design } from "@quiet-render/render";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
} from "react";
import { editorSession } from "../../../design/editorSession";
import type { Editable } from "../../../design/fixes";
import { commit, createHistory, type History, redo, undo } from "../../../design/history";
import { type LogoAsset, logoOf, registerLogo } from "../../../design/logoAssets";
import type { OutputSettings } from "../../../design/output";
import { DESIGN_KEY, readStoredEditor, serializeEditor } from "../../../design/persistence";
import { writeStorage } from "../../../lib/store";

type Action =
  | {
      readonly type: "commit";
      readonly recipe: (state: Editable) => Editable;
      readonly key: string | undefined;
      readonly at: number;
    }
  | { readonly type: "undo" }
  | { readonly type: "redo" };

function restore(): History<Editable> {
  const current = editorSession.get();
  if (current) return current;
  const { state, logo } = readStoredEditor();
  if (logo) registerLogo(logo.asset, logo.id);
  return createHistory(state);
}

function reduce(history: History<Editable>, action: Action): History<Editable> {
  if (action.type === "undo") return undo(history);
  if (action.type === "redo") return redo(history);
  return commit(history, action.recipe(history.present), action);
}

const SAVE_DELAY_MS = 300;

export interface Editor extends Editable {
  /** The image of the design's logo, when it has one. */
  readonly logo: LogoAsset | undefined;
  /** `key` names the control, so one drag of a slider is one undo step. */
  change(recipe: (design: Design) => Design, key?: string): void;
  setOutput(patch: Partial<OutputSettings>, key?: string): void;
  apply(recipe: (state: Editable) => Editable): void;
  undo(): void;
  redo(): void;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
}

/** The design being edited: undoable, and saved on this device as the last design. */
export function useEditorState(): Editor {
  const [history, dispatch] = useReducer(reduce, undefined, restore);
  const { present } = history;
  const logo = logoOf(present.design);

  const save = useRef(() => {});
  useEffect(() => {
    save.current = () => writeStorage(DESIGN_KEY, serializeEditor(present, logo));
    const timer = setTimeout(save.current, SAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [present, logo]);
  useEffect(() => editorSession.set(history), [history]);
  // Leaving the page inside the delay must not lose the last change: other pages read it.
  useEffect(() => () => save.current(), []);

  const apply = useCallback((recipe: (state: Editable) => Editable, key?: string) => {
    dispatch({ type: "commit", recipe, key, at: performance.now() });
  }, []);
  const change = useCallback<Editor["change"]>(
    (recipe, key) => apply((state) => ({ ...state, design: recipe(state.design) }), key),
    [apply],
  );
  const setOutput = useCallback<Editor["setOutput"]>(
    (patch, key) => apply((state) => ({ ...state, output: { ...state.output, ...patch } }), key),
    [apply],
  );
  const undoEdit = useCallback(() => dispatch({ type: "undo" }), []);
  const redoEdit = useCallback(() => dispatch({ type: "redo" }), []);
  const canUndo = history.past.length > 0;
  const canRedo = history.future.length > 0;

  return useMemo(
    () => ({
      ...present,
      logo,
      change,
      setOutput,
      apply,
      undo: undoEdit,
      redo: redoEdit,
      canUndo,
      canRedo,
    }),
    [present, logo, change, setOutput, apply, undoEdit, redoEdit, canUndo, canRedo],
  );
}

export const EditorContext = createContext<Editor | null>(null);

export function useEditor(): Editor {
  const editor = useContext(EditorContext);
  if (!editor) throw new Error("useEditor needs an EditorContext");
  return editor;
}
