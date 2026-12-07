import { useEffect } from "react";

/** Keeps the screen on while `active`, where the browser allows it. */
export function useWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | undefined;
    let done = false;
    const acquire = () => {
      if (document.visibilityState !== "visible" || (lock && !lock.released)) return;
      navigator.wakeLock.request("screen").then(
        (next) => {
          if (done) void next.release();
          else lock = next;
        },
        // Refused on battery saver or without focus; the screen may simply dim.
        () => undefined,
      );
    };
    acquire();
    // The browser drops the lock whenever the page is hidden.
    document.addEventListener("visibilitychange", acquire);
    return () => {
      done = true;
      document.removeEventListener("visibilitychange", acquire);
      void lock?.release();
    };
  }, [active]);
}
