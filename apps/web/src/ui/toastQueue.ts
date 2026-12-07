export const MAX_TOASTS = 2;

export interface Queued {
  readonly key?: string;
  readonly sticky?: boolean;
  readonly action?: unknown;
}

/** Adds `entry`, replacing one with the same key and dropping the oldest past the cap. */
export function enqueue<T extends Queued>(list: readonly T[], entry: T): readonly T[] {
  const next = [
    ...(entry.key === undefined ? list : list.filter((queued) => queued.key !== entry.key)),
    entry,
  ];
  while (next.length > MAX_TOASTS) {
    const oldest = next.findIndex((queued) => !queued.sticky);
    if (oldest < 0 || oldest === next.length - 1) break;
    next.splice(oldest, 1);
  }
  return next;
}

/** An action offered on one page means nothing on the next; sticky toasts stay. */
export function leavePage<T extends Queued>(list: readonly T[]): readonly T[] {
  return list.filter((queued) => queued.sticky || queued.action === undefined);
}
