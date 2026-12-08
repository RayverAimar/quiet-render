import { useSyncExternalStore } from "react";

export const DESKTOP = "(min-width: 900px)";
export const TOUCH = "(pointer: coarse)";
export const PHONE = "(max-width: 599.98px)";

export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (listener) => {
      const list = matchMedia(query);
      list.addEventListener("change", listener);
      return () => list.removeEventListener("change", listener);
    },
    () => matchMedia(query).matches,
  );
}
