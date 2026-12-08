import { useCallback, useEffect, useRef, useState } from "react";

type JobState<Id extends string> =
  | { readonly status: "idle" }
  | {
      readonly status: "running";
      readonly id: Id;
      readonly completed: number;
      readonly total: number;
    }
  | { readonly status: "failed"; readonly id: Id; readonly error: unknown }
  | {
      readonly status: "cancelled";
      readonly id: Id;
      readonly completed: number;
      readonly total: number;
    };

type Progress = (completed: number, total: number) => void;

export interface Job<Id extends string = string> {
  readonly state: JobState<Id>;
  run(
    id: Id,
    work: (signal: AbortSignal, progress: Progress) => Promise<void>,
    total: number,
  ): void;
  cancel(): void;
}

/** One long task at a time, named by `id`, with progress; cancelling or leaving the page aborts it. */
export function useJob<Id extends string>(): Job<Id> {
  const [state, setState] = useState<JobState<Id>>({ status: "idle" });
  const controller = useRef<AbortController>(undefined);

  useEffect(() => () => controller.current?.abort(), []);

  const run = useCallback<Job<Id>["run"]>((id, work, total) => {
    controller.current?.abort();
    const current = new AbortController();
    controller.current = current;
    setState({ status: "running", id, completed: 0, total });
    work(current.signal, (completed, of) => {
      if (!current.signal.aborted) setState({ status: "running", id, completed, total: of });
    }).then(
      () => {
        if (!current.signal.aborted) setState({ status: "idle" });
      },
      (error: unknown) => {
        if (current.signal.aborted) return;
        console.error(error);
        setState({ status: "failed", id, error });
      },
    );
  }, []);

  const cancel = useCallback(() => {
    controller.current?.abort();
    setState((current) =>
      current.status === "running"
        ? {
            status: "cancelled",
            id: current.id,
            completed: current.completed,
            total: current.total,
          }
        : current,
    );
  }, []);

  return { state, run, cancel };
}
