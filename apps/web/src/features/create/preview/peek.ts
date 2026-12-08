import type { Design } from "@quiet-render/render";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { QrView } from "../../../engine/useQr";
import { sameValue } from "../../../lib/sameValue";

/** A design drawn on the stage without being applied. */
export interface PeekImage {
  readonly design: Design;
  readonly svg: string;
}

export interface PeekControls {
  /** Shows `design` on the stage; `undefined` goes back to the real one. */
  readonly show: (design: Design | undefined) => void;
  /** Renders designs ahead, so showing one of them later is instant. */
  readonly warm: (designs: readonly Design[]) => () => void;
}

export const PeekContext = createContext<PeekControls>({ show: () => {}, warm: () => () => {} });

const usePeek = () => useContext(PeekContext);

// Long enough to cover the gap between two adjacent options, short enough to feel immediate.
const CLEAR_DELAY_MS = 80;

/** The design under the pointer; leaving clears it only if no other option is entered meanwhile. */
export function usePeekTarget(): readonly [
  Design | undefined,
  (design: Design | undefined) => void,
] {
  const [target, setTarget] = useState<Design>();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const show = useCallback((design: Design | undefined) => {
    clearTimeout(timer.current);
    if (design) setTarget(design);
    else timer.current = setTimeout(() => setTarget(undefined), CLEAR_DELAY_MS);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  return [target, show];
}

/**
 * The peek to draw: only a finished render of exactly the design under the pointer, never an older
 * one. Once that design is applied and its own render has landed, the stage shows the real thing.
 */
export function matchPeek(
  target: Design | undefined,
  view: QrView,
  applied: { readonly design: Design; readonly ready: boolean },
): PeekImage | undefined {
  if (!target || view.status !== "ready" || !view.svg) return undefined;
  if (applied.ready && sameValue(target, applied.design)) return undefined;
  return { design: target, svg: view.svg };
}

/**
 * `onPreview` for a group of options: each value tried on as `previewOf(value)`. The group's
 * designs are rendered ahead, so moving across the options never waits on the engine.
 */
export function usePreviewOptions<T extends string>(
  values: readonly T[],
  previewOf: (value: T) => Design,
): (value: T | undefined) => void {
  const { show, warm } = usePeek();
  const latest = useRef(previewOf);
  latest.current = previewOf;
  const designs = values.map(previewOf);
  const signature = JSON.stringify(designs);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the designs change identity every render; their content is the key
  const stable = useMemo(() => designs, [signature]);
  useEffect(() => warm(stable), [warm, stable]);
  return useCallback(
    (value: T | undefined) => show(value === undefined ? undefined : latest.current(value)),
    [show],
  );
}
