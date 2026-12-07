/** The part of `Worker`, a worker's `self` and `MessagePort` that the protocol needs. */
export interface Endpoint {
  postMessage(message: unknown): void;
  onmessage: ((event: MessageEvent) => void) | null;
  /** Workers report an uncaught failure here; ports never do. */
  onerror?: ((event: never) => void) | null;
}

type Request<Req> =
  | { readonly id: number; readonly type: "run"; readonly payload: Req }
  | { readonly id: number; readonly type: "cancel" };

type Response<Res, Progress> =
  | { readonly id: number; readonly type: "done"; readonly result: Res }
  | { readonly id: number; readonly type: "progress"; readonly progress: Progress }
  | { readonly id: number; readonly type: "error"; readonly message: string }
  | { readonly id: number; readonly type: "aborted" };

interface CallOptions<Progress> {
  readonly signal?: AbortSignal;
  readonly onProgress?: (progress: Progress) => void;
}

export interface Client<Req, Res, Progress = never> {
  call(payload: Req, options?: CallOptions<Progress>): Promise<Res>;
}

export class WorkerCallError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WorkerCallError";
  }
}

interface Pending<Res, Progress> {
  readonly resolve: (result: Res) => void;
  readonly reject: (reason: unknown) => void;
  readonly onProgress: ((progress: Progress) => void) | undefined;
}

/** `connect` runs on the first call, so a worker nobody uses is never started. */
export function createClient<Req, Res, Progress = never>(
  connect: () => Endpoint,
): Client<Req, Res, Progress> {
  const pending = new Map<number, Pending<Res, Progress>>();
  let endpoint: Endpoint | undefined;
  let nextId = 1;

  function open(): Endpoint {
    if (endpoint) return endpoint;
    const opened = connect();
    opened.onmessage = (event: MessageEvent<Response<Res, Progress>>) => {
      const message = event.data;
      const call = pending.get(message.id);
      if (!call) return;
      if (message.type === "progress") {
        call.onProgress?.(message.progress);
        return;
      }
      pending.delete(message.id);
      if (message.type === "done") call.resolve(message.result);
      else if (message.type === "error") call.reject(new WorkerCallError(message.message));
    };
    opened.onerror = () => {
      // A crashed worker answers nothing more; the next call starts a fresh one.
      endpoint = undefined;
      for (const call of pending.values()) call.reject(new WorkerCallError("worker failed"));
      pending.clear();
    };
    endpoint = opened;
    return opened;
  }

  return {
    call(payload, options = {}) {
      const { signal, onProgress } = options;
      if (signal?.aborted) return Promise.reject(signal.reason);
      const target = open();
      const id = nextId++;
      return new Promise<Res>((resolve, reject) => {
        pending.set(id, { resolve, reject, onProgress });
        signal?.addEventListener(
          "abort",
          () => {
            if (!pending.delete(id)) return;
            target.postMessage({ id, type: "cancel" } satisfies Request<Req>);
            reject(signal.reason);
          },
          { once: true },
        );
        target.postMessage({ id, type: "run", payload } satisfies Request<Req>);
      });
    },
  };
}

export interface HandlerContext<Progress> {
  readonly signal: AbortSignal;
  readonly progress: (progress: Progress) => void;
}

const nextTask = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

export function serve<Req, Res, Progress = never>(
  endpoint: Endpoint,
  handler: (payload: Req, context: HandlerContext<Progress>) => Promise<Res>,
): void {
  const running = new Map<number, AbortController>();
  const reply = (message: Response<Res, Progress>): void => endpoint.postMessage(message);

  async function run(id: number, payload: Req): Promise<void> {
    const controller = new AbortController();
    running.set(id, controller);
    const { signal } = controller;
    try {
      // A cancel queued behind this request is handled first, so superseded work never starts.
      await nextTask();
      signal.throwIfAborted();
      const result = await handler(payload, {
        signal,
        progress: (progress) => reply({ id, type: "progress", progress }),
      });
      reply(signal.aborted ? { id, type: "aborted" } : { id, type: "done", result });
    } catch (error) {
      if (signal.aborted) reply({ id, type: "aborted" });
      else reply({ id, type: "error", message: error instanceof Error ? error.message : "failed" });
    } finally {
      running.delete(id);
    }
  }

  endpoint.onmessage = (event: MessageEvent<Request<Req>>) => {
    const message = event.data;
    if (message.type === "cancel") running.get(message.id)?.abort();
    else void run(message.id, message.payload);
  };
}

/** `serve` on the global scope of the worker this module runs in. */
export function serveWorker<Req, Res, Progress = never>(
  handler: (payload: Req, context: HandlerContext<Progress>) => Promise<Res>,
): void {
  serve(self as Endpoint, handler);
}
