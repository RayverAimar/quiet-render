import { type RefObject, useEffect, useState } from "react";

/**
 * True while `open` and until the element's closing transition ends, so a closed overlay keeps
 * no live content mounted yet does not go blank while it fades. Call it after `useModal`.
 */
export function usePresence(open: boolean, ref: RefObject<HTMLElement | null>): boolean {
  const [present, setPresent] = useState(open);
  if (open && !present) setPresent(true);

  useEffect(() => {
    if (open) return;
    let current = true;
    const fading = ref.current?.getAnimations() ?? [];
    void Promise.allSettled(fading.map((animation) => animation.finished)).then(() => {
      if (current) setPresent(false);
    });
    return () => {
      current = false;
    };
  }, [open, ref]);

  return open || present;
}
