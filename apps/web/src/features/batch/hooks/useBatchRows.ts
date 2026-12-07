import type { EncodeOptions } from "@quiet-render/encoder";
import { useMemo, useState } from "react";
import { useDebouncedTask } from "../../../engine/useDebouncedTask";
import type { Table } from "../csv/parse";
import type { BatchRow, Mapping } from "../rows/analyze";
import { rowAnalyzer } from "../workers";

const DEBOUNCE_MS = 150;

export interface BatchRows {
  /** `undefined` until the first analysis is back. */
  readonly rows: readonly BatchRow[] | undefined;
  /** The rows still reflect an older mapping; a newer analysis is on its way. */
  readonly stale: boolean;
  /** The latest analysis failed; `rows`, if any, are from an older mapping. */
  readonly failed: boolean;
  retry(): void;
}

/** Every row checked off the main thread, after typing in the mapping pauses. */
export function useBatchRows(
  table: Table,
  mapping: Mapping,
  encodeOptions: EncodeOptions,
): BatchRows {
  const [attempt, setAttempt] = useState(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new attempt reruns the same request
  const run = useMemo(
    () => (signal: AbortSignal) => rowAnalyzer.call({ table, mapping, encodeOptions }, { signal }),
    [table, mapping, encodeOptions, attempt],
  );
  const task = useDebouncedTask(run, DEBOUNCE_MS);
  const retry = () => setAttempt((n) => n + 1);
  switch (task.status) {
    case "done":
      return { rows: task.result, stale: false, failed: false, retry };
    case "idle":
      return { rows: undefined, stale: true, failed: false, retry };
    case "pending":
      return { rows: task.previous, stale: true, failed: false, retry };
    case "failed":
      return { rows: task.previous, stale: false, failed: true, retry };
  }
}
