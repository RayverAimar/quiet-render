import {
  type ReactNode,
  type TransitionEvent,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { cx } from "../lib/cx";
import "./Collapse.css";

interface CollapseProps {
  readonly open: boolean;
  readonly children: ReactNode;
  readonly className?: string;
  readonly id?: string;
}

// Settles the clip even when no transition runs, e.g. a change of a fraction of a pixel.
const SETTLE_MS = 600;

/**
 * Follows its content's height with a transition, so what opens, closes or changes inside never
 * jumps. Closed, it keeps its last content until it has shrunk away, then unmounts it.
 */
export function Collapse({ open, children, className, id }: CollapseProps) {
  const inner = useRef<HTMLDivElement>(null);
  const kept = useRef<ReactNode>(children);
  if (open) kept.current = children;
  const [present, setPresent] = useState(open);
  if (open && !present) setPresent(true);
  const [content, setContent] = useState<number>();
  const [moving, setMoving] = useState(false);
  const target = open ? content : 0;
  const last = useRef(target);
  const isOpen = useRef(open);
  isOpen.current = open;

  const settle = useCallback(() => {
    setMoving(false);
    if (!isOpen.current) setPresent(false);
  }, []);

  useLayoutEffect(() => {
    const node = inner.current;
    if (!node) return;
    const observer = new ResizeObserver(() => setContent(node.offsetHeight));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const before = last.current;
    last.current = target;
    if (before === undefined || before === target) return;
    setMoving(true);
    const timer = setTimeout(settle, SETTLE_MS);
    return () => clearTimeout(timer);
  }, [target, settle]);

  function onEnd(event: TransitionEvent): void {
    if (event.target === event.currentTarget && event.propertyName === "height") settle();
  }

  return (
    <div
      id={id}
      className={cx("ui-collapse", className)}
      data-open={open}
      data-moving={moving || undefined}
      style={{ height: target }}
      onTransitionEnd={onEnd}
      onTransitionCancel={onEnd}
    >
      <div ref={inner}>{present && kept.current}</div>
    </div>
  );
}
