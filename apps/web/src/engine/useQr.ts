import type { Design, Purpose } from "@quiet-render/render";
import { useEffect, useMemo, useRef, useState } from "react";
import { engine } from "./clients";
import type { LogoImage, QrInfo, QrResult, QrSource } from "./protocol";
import { qrKey, qrResults } from "./renderCache";
import { createThrottle, type Throttle } from "./throttle";

const THROTTLE_MS = 80;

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

type Good = Extract<QrResult, { ok: true }>;

const EMPTY: QrView = { status: "empty", svg: undefined, info: undefined };

function view(status: QrView["status"], result: Good | undefined): QrView {
  return result ? { status, svg: result.svg, info: result.info } : { ...EMPTY, status };
}

/**
 * A live SVG of `text` in `design`, rendered off the main thread and throttled, so a slider drag
 * keeps drawing. A render made before for the same inputs shows at once. Keep `design` stable.
 */
export function useQr(text: string, design: Design, options: QrOptions = {}): QrView {
  const { purpose = "screen", logo, paused = false } = options;
  const source = useMemo<QrSource | null>(
    () => (text === "" ? null : { text, design, purpose, ...(logo && { logo }) }),
    [text, design, purpose, logo],
  );
  const key = source && qrKey(source);
  const hit = key === null ? undefined : qrResults.get(key);
  const [landed, setLanded] = useState<{ readonly key: string; readonly result: QrResult }>();
  const [failed, setFailed] = useState<string>();
  const [lastGood, setLastGood] = useState<Good>();
  const throttle = useRef<Throttle>(undefined);

  useEffect(() => {
    const created = createThrottle(THROTTLE_MS);
    throttle.current = created;
    return () => created.dispose();
  }, []);

  const needed = source !== null && key !== null && hit === undefined && !paused;
  useEffect(() => {
    if (!needed || !source || !key) return;
    throttle.current?.run(async (signal) => {
      try {
        const result = await engine.call(source, { signal });
        qrResults.set(key, result);
        setLanded({ key, result });
      } catch {
        if (!signal.aborted) setFailed(key);
      }
    });
  }, [needed, source, key]);

  if (!key) return EMPTY;
  const result = hit ?? (landed?.key === key ? landed.result : undefined);
  if (result) {
    if (!result.ok) return { ...EMPTY, status: "too_long" };
    // Held in state, not a ref, so a render React discards cannot leave its result behind.
    if (result !== lastGood) setLastGood(result);
    return view("ready", result);
  }
  return view(failed === key ? "failed" : "rendering", lastGood);
}
