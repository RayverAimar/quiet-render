import type { ReactNode } from "react";
import { cx } from "../lib/cx";
import { Icon, type IconName } from "./Icon";
import "./Pill.css";

export type PillTone = "positive" | "caution" | "negative" | "neutral" | "busy";

const ICONS: Readonly<Record<Exclude<PillTone, "busy">, IconName>> = {
  positive: "check-circle",
  caution: "alert-triangle",
  negative: "x-circle",
  neutral: "info",
};

interface PillProps {
  readonly tone: PillTone;
  readonly children: ReactNode;
  /** Makes the pill a button, e.g. to open the list of findings. */
  readonly onClick?: () => void;
}

/** Status as icon plus text, so colour is never the only signal. */
export function Pill({ tone, children, onClick }: PillProps) {
  const className = cx("ui-pill", `ui-pill--${tone}`, onClick && "ui-pill--action");
  const content = (
    <>
      {tone === "busy" ? (
        <span className="ui-pill__spinner" aria-hidden="true" />
      ) : (
        <Icon name={ICONS[tone]} size={16} />
      )}
      <span>{children}</span>
    </>
  );
  return onClick ? (
    <button type="button" className={className} onClick={onClick}>
      {content}
    </button>
  ) : (
    <span className={className}>{content}</span>
  );
}
