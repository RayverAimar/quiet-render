import type { Design, Purpose } from "@quiet-render/render";
import { useMemo } from "react";
import { engine } from "./clients";
import type { LogoImage, QrInfo, QrResult } from "./protocol";
import { useDebouncedTask } from "./useDebouncedTask";

const DEBOUNCE_MS = 150;

export interface QrView {
  readonly status: "empty" | "rendering" | "ready" | "too_long" | "failed";
  /** The latest good render; it stays while a newer one is on its way. */
  readonly svg: string | undefined;
  readonly info: QrInfo | undefined;
}

interface QrOptions {
  readonly purpose?: Purpose;
  readonly logo?: LogoImage | undefined;
  /** Holds back new renders, keeping the last one, so a more important render goes first. */
  readonly paused?: boolean;
}

const EMPTY: QrView = { status: "empty", svg: undefined, info: undefined };

function view(status: QrView["status"], result: QrResult | undefined): QrView {
  return result?.ok ? { status, svg: result.svg, info: result.info } : { ...EMPTY, status };
}

/** A live SVG of `text` in `design`, rendered off the main thread. Keep `design` referentially stable. */
export function useQr(text: string, design: Design, options: QrOptions = {}): QrView {
  const { purpose = "screen", logo, paused = false } = options;
  const run = useMemo(() => {
    if (text === "") return null;
    return (signal: AbortSignal) =>
      engine.call({ text, design, purpose, ...(logo && { logo }) }, { signal });
  }, [text, design, purpose, logo]);
  const task = useDebouncedTask(run, DEBOUNCE_MS, paused);

  switch (task.status) {
    case "idle":
      return run ? view("rendering", undefined) : EMPTY;
    case "pending":
      return view("rendering", task.previous);
    case "failed":
      return view("failed", task.previous);
    case "done":
      return task.result.ok ? view("ready", task.result) : view("too_long", undefined);
  }
}
