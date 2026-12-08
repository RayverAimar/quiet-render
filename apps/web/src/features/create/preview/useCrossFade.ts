import type { Design } from "@quiet-render/render";
import { useState } from "react";

export interface CodeLayer {
  readonly svg: string;
  readonly design: Design;
}

// Changes closer together than this are one gesture (typing, a drag): they swap without a fade.
const GESTURE_MS = 300;

interface Layers {
  readonly current: CodeLayer;
  readonly leaving: CodeLayer | undefined;
  readonly at: number;
}

/** The layer fading out above a new code, kept only for a deliberate, isolated change. */
export function useCrossFade(
  layer: CodeLayer,
  instant: boolean,
): { readonly leaving: CodeLayer | undefined; readonly onLeft: () => void } {
  const [layers, setLayers] = useState<Layers>({ current: layer, leaving: undefined, at: 0 });
  if (layers.current.svg !== layer.svg) {
    const now = performance.now();
    const calm = !instant && now - layers.at > GESTURE_MS;
    setLayers({ current: layer, leaving: calm ? layers.current : undefined, at: now });
  }
  return {
    leaving: layers.leaving,
    onLeft: () => setLayers((current) => ({ ...current, leaving: undefined })),
  };
}
