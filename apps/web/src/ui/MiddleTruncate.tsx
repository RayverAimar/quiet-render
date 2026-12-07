import { cx } from "../lib/cx";
import "./MiddleTruncate.css";

const TAIL = 10;

/** One line that keeps both ends of a long value, where the difference between rows usually is. */
export function MiddleTruncate({
  text,
  className,
}: {
  readonly text: string;
  readonly className?: string;
}) {
  const cut = Math.max(0, text.length - TAIL);
  return (
    <span className={cx("ui-middle-truncate", className)} title={text}>
      <span className="ui-middle-truncate__head">{text.slice(0, cut)}</span>
      <span className="ui-middle-truncate__tail">{text.slice(cut)}</span>
    </span>
  );
}
