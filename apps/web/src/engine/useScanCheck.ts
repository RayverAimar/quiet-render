import type { CheckReport } from "@quiet-render/check";
import type { Design, Purpose } from "@quiet-render/render";
import { useMemo, useState } from "react";
import { checker } from "./clients";
import type { CheckProgressUpdate, CheckResult, LogoImage } from "./protocol";
import { type TaskState, useDebouncedTask } from "./useDebouncedTask";

const DEBOUNCE_MS = 400;

export type ScanCheck =
  | { readonly status: "idle" }
  | { readonly status: "failed" }
  | { readonly status: "too_long" }
  | {
      readonly status: "checking";
      readonly progress: CheckProgressUpdate | undefined;
      /** The last finished report, held while the new one runs so the verdict does not blink. */
      readonly previous: CheckReport | undefined;
    }
  | { readonly status: "done"; readonly report: CheckReport };

interface ScanCheckOptions {
  readonly purpose?: Purpose;
  readonly printSideMm?: number | undefined;
  /** Width in px of the exported file, so the verdict matches the file and not just the screen. */
  readonly width?: number | undefined;
  readonly logo?: LogoImage | undefined;
  /** `false` pauses checking, e.g. while the content is invalid. */
  readonly enabled?: boolean;
}

/** Decodes the design with zxing under the lab degradations, off the main thread. */
export function useScanCheck(
  text: string,
  design: Design,
  options: ScanCheckOptions = {},
): ScanCheck {
  const texts = useMemo(() => [text], [text]);
  return useScanChecks(texts, design, options)[0] ?? IDLE;
}

const IDLE: ScanCheck = { status: "idle" };

/** `useScanCheck` for several contents in one task; `texts` must be memoized. */
export function useScanChecks(
  texts: readonly string[],
  design: Design,
  options: ScanCheckOptions = {},
): readonly ScanCheck[] {
  const { purpose = "screen", printSideMm, width, logo, enabled = true } = options;
  const [progress, setProgress] = useState<readonly (CheckProgressUpdate | undefined)[]>([]);
  const run = useMemo(() => {
    if (!enabled || texts.length === 0 || texts.includes("")) return null;
    return (signal: AbortSignal) => {
      setProgress([]);
      return Promise.all(
        texts.map((text, n) =>
          checker.call(
            {
              text,
              design,
              purpose,
              ...(logo && { logo }),
              ...(printSideMm !== undefined && { printSideMm }),
              ...(width !== undefined && { width }),
            },
            {
              signal,
              onProgress: (update) =>
                setProgress((current) => Object.assign([...current], { [n]: update })),
            },
          ),
        ),
      );
    };
  }, [texts, design, purpose, printSideMm, width, logo, enabled]);
  const task = useDebouncedTask(run, DEBOUNCE_MS);

  return texts.map((_, n) => checkAt(task, progress[n], n));
}

function checkAt(
  task: TaskState<readonly CheckResult[]>,
  progress: CheckProgressUpdate | undefined,
  n: number,
): ScanCheck {
  switch (task.status) {
    case "idle":
      return IDLE;
    case "pending": {
      const previous = task.previous?.[n];
      return { status: "checking", progress, previous: previous?.ok ? previous.report : undefined };
    }
    case "failed":
      return { status: "failed" };
    case "done": {
      const result = task.result[n];
      if (!result) return IDLE;
      return result.ok ? { status: "done", report: result.report } : { status: "too_long" };
    }
  }
}
