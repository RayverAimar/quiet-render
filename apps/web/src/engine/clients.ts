import type {
  CheckProgressUpdate,
  CheckRequest,
  CheckResult,
  QrRequest,
  QrResult,
} from "./protocol";
import { createClient } from "./rpc";

export const engine = createClient<QrRequest, QrResult>(
  () =>
    new Worker(new URL("./engine.worker.ts", import.meta.url), { type: "module", name: "engine" }),
);

export const checker = createClient<CheckRequest, CheckResult, CheckProgressUpdate>(
  () =>
    new Worker(new URL("./checker.worker.ts", import.meta.url), {
      type: "module",
      name: "checker",
    }),
);
