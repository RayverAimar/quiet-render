import { createStore, useStore } from "../lib/store";

/** The app is cached for offline use: a controlling worker, or one that just finished installing. */
export const offlineReady = createStore(Boolean(globalThis.navigator?.serviceWorker?.controller));

export function useOfflineReady(): boolean {
  return useStore(offlineReady);
}
