export interface Queued {
  readonly key?: string;
  readonly sticky?: boolean;
  readonly action?: unknown;
}

/** Shows one message at a time: `entry` replaces every toast but a sticky one with another key. */
export function enqueue<T extends Queued>(list: readonly T[], entry: T): readonly T[] {
  return [
    ...list.filter(
      (queued) => queued.sticky && (entry.key === undefined || queued.key !== entry.key),
    ),
    entry,
  ];
}

/** An action offered on one page means nothing on the next; sticky toasts stay. */
export function leavePage<T extends Queued>(list: readonly T[]): readonly T[] {
  return list.filter((queued) => queued.sticky || queued.action === undefined);
}
