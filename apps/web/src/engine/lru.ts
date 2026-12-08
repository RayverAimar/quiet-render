/** A map that keeps the `max` most recently used entries; `onEvict` hears about the rest. */
export interface Lru<K, V> {
  get(key: K): V | undefined;
  set(key: K, value: V): void;
}

export function createLru<K, V>(max: number, onEvict?: (value: V) => void): Lru<K, V> {
  const entries = new Map<K, V>();
  return {
    get(key) {
      const value = entries.get(key);
      if (value === undefined) return undefined;
      entries.delete(key);
      entries.set(key, value);
      return value;
    },
    set(key, value) {
      entries.delete(key);
      entries.set(key, value);
      for (const [oldest, evicted] of entries) {
        if (entries.size <= max) break;
        entries.delete(oldest);
        onEvict?.(evicted);
      }
    },
  };
}
