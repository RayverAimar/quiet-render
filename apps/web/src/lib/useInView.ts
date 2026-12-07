import { type RefCallback, useCallback, useEffect, useState } from "react";

/** Whether at least `threshold` of the element is on screen; `true` until it is measured. */
export function useInView<T extends Element>(threshold = 0.25): [RefCallback<T>, boolean] {
  const [element, setElement] = useState<T | null>(null);
  const [inView, setInView] = useState(true);
  useEffect(() => {
    if (!element) return;
    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry?.isIntersecting ?? true),
      { threshold },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [element, threshold]);
  return [useCallback((node: T | null) => setElement(node), []), inView];
}
