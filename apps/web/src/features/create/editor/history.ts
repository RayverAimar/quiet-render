export interface History<T> {
  readonly past: readonly T[];
  readonly present: T;
  readonly future: readonly T[];
  /** The edit that produced `present`, for merging a slider drag into one step. */
  readonly last?: { readonly key: string; readonly at: number };
}

const LIMIT = 100;
const MERGE_WINDOW_MS = 800;

export function createHistory<T>(present: T): History<T> {
  return { past: [], present, future: [] };
}

interface Edit {
  /** Edits with the same key in quick succession undo as one. */
  readonly key?: string | undefined;
  readonly at: number;
}

export function commit<T>(history: History<T>, next: T, { key, at }: Edit): History<T> {
  if (Object.is(next, history.present)) return history;
  const { last } = history;
  const merges = key !== undefined && last?.key === key && at - last.at < MERGE_WINDOW_MS;
  return {
    past: merges ? history.past : [...history.past, history.present].slice(-LIMIT),
    present: next,
    future: [],
    ...(key !== undefined && { last: { key, at } }),
  };
}

export function undo<T>(history: History<T>): History<T> {
  const previous = history.past.at(-1);
  if (previous === undefined) return history;
  return {
    past: history.past.slice(0, -1),
    present: previous,
    future: [history.present, ...history.future],
  };
}

export function redo<T>(history: History<T>): History<T> {
  const [next, ...future] = history.future;
  if (next === undefined) return history;
  return { past: [...history.past, history.present], present: next, future };
}
