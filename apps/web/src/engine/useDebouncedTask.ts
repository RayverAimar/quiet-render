import { useEffect, useRef, useState } from "react";

export type TaskState<T> =
  | { readonly status: "idle" }
  | { readonly status: "pending"; readonly previous: T | undefined }
  | { readonly status: "done"; readonly result: T }
  | { readonly status: "failed"; readonly previous: T | undefined };

function lastResult<T>(state: TaskState<T>): T | undefined {
  if (state.status === "done") return state.result;
  return state.status === "idle" ? undefined : state.previous;
}

/**
 * Runs `run` after `delayMs` without a newer one, aborting whatever was in flight. `run` must be
 * memoized; `null` means there is nothing to do. The first run is not delayed. While `paused`,
 * nothing starts and the last result stays.
 */
export function useDebouncedTask<T>(
  run: ((signal: AbortSignal) => Promise<T>) | null,
  delayMs: number,
  paused = false,
): TaskState<T> {
  const [state, setState] = useState<TaskState<T>>({ status: "idle" });
  const hasRun = useRef(false);

  useEffect(() => {
    if (paused) return;
    if (!run) {
      setState({ status: "idle" });
      return;
    }
    const controller = new AbortController();
    const { signal } = controller;
    setState((current) => ({ status: "pending", previous: lastResult(current) }));
    const timer = setTimeout(
      () => {
        run(signal).then(
          (result) => {
            if (!signal.aborted) setState({ status: "done", result });
          },
          () => {
            if (signal.aborted) return;
            setState((current) => ({ status: "failed", previous: lastResult(current) }));
          },
        );
      },
      hasRun.current ? delayMs : 0,
    );
    hasRun.current = true;
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [run, delayMs, paused]);

  return state;
}
