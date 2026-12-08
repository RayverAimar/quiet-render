type Job = (signal: AbortSignal) => Promise<void>;

export interface Throttle {
  /** Starts `job` once nothing is in flight and `intervalMs` passed since the last start; a newer job replaces one still waiting. */
  run(job: Job): void;
  /** Aborts the job in flight and forgets the waiting one. */
  dispose(): void;
}

/** Leading and trailing: the first change shows at once, the last one always lands, none queue up. */
export function createThrottle(intervalMs: number): Throttle {
  const controller = new AbortController();
  let waiting: Job | undefined;
  let busy = false;
  let lastStart = Number.NEGATIVE_INFINITY;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function pump(): void {
    if (busy || !waiting || timer !== undefined || controller.signal.aborted) return;
    const wait = lastStart + intervalMs - performance.now();
    if (wait > 0) {
      timer = setTimeout(() => {
        timer = undefined;
        pump();
      }, wait);
      return;
    }
    const job = waiting;
    waiting = undefined;
    busy = true;
    lastStart = performance.now();
    const done = () => {
      busy = false;
      pump();
    };
    job(controller.signal).then(done, done);
  }

  return {
    run(job) {
      waiting = job;
      pump();
    },
    dispose() {
      controller.abort();
      clearTimeout(timer);
      waiting = undefined;
    },
  };
}
