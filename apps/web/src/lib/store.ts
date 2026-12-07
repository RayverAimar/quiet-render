import { useSyncExternalStore } from "react";

export interface Store<T> {
  get(): T;
  set(value: T): void;
  subscribe(listener: () => void): () => void;
}

export function createStore<T>(initial: T): Store<T> {
  let value = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    set(next) {
      if (Object.is(next, value)) return;
      value = next;
      for (const listener of listeners) listener();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

function readStorage(key: string): string | null {
  // Storage throws in private modes and when cookies are blocked.
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** `null` removes the key. A full or blocked storage is not an error the person can act on. */
export function writeStorage(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {}
}

/** Stored JSON as an object with the named keys, all of them still unchecked. */
export function storedFields<K extends string>(value: unknown): Partial<Record<K, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value : {};
}

export function readStoredJson(key: string): unknown {
  const raw = readStorage(key);
  if (raw === null) return undefined;
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

/** A store whose value survives reloads; `parse` returns undefined for anything it does not accept. */
export function createPersistentStore<T extends string>(
  key: string,
  parse: (raw: string | null) => T | undefined,
  fallback: () => T,
): Store<T> {
  const store = createStore(parse(readStorage(key)) ?? fallback());
  return {
    ...store,
    set(value) {
      writeStorage(key, value);
      store.set(value);
    },
  };
}

export function useStore<T>(store: Store<T>): T {
  return useSyncExternalStore(store.subscribe, store.get);
}
