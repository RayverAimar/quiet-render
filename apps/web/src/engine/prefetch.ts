import { engine } from "./clients";
import type { QrSource } from "./protocol";
import { qrKey, qrResults } from "./renderCache";

/** Renders `sources` one after another into the cache, skipping those already there. */
export async function prefetchQr(sources: readonly QrSource[], signal: AbortSignal): Promise<void> {
  for (const source of sources) {
    if (signal.aborted) return;
    const key = qrKey(source);
    if (qrResults.get(key)) continue;
    try {
      qrResults.set(key, await engine.call(source, { signal }));
    } catch {
      return;
    }
  }
}
