import type { Severity } from "@quiet-render/payloads";
import { useState } from "react";
import { Disclosure } from "./Disclosure";
import { Notice, NoticeList, type NoticeTone } from "./Notice";
import "./NoticeSummary.css";

export interface SummaryItem {
  readonly id: string;
  readonly severity: Severity;
  readonly text: string;
}

const TONE: Readonly<Record<Severity, NoticeTone>> = {
  info: "info",
  warn: "caution",
  danger: "danger",
};

const RANK: Readonly<Record<Severity, number>> = { danger: 0, warn: 1, info: 2 };

interface NoticeSummaryProps {
  readonly items: readonly SummaryItem[];
  /** The toggle that shows the other reasons, such as "Why?". */
  readonly moreLabel: string;
}

/** One headline, the most serious; the other reasons wait behind `moreLabel`. */
export function NoticeSummary({ items, moreLabel }: NoticeSummaryProps) {
  const [open, setOpen] = useState(false);
  const [first, ...rest] = [...items].sort((a, b) => RANK[a.severity] - RANK[b.severity]);
  if (!first) return null;
  return (
    <div className="ui-notice-summary">
      <Notice tone={TONE[first.severity]}>{first.text}</Notice>
      {rest.length > 0 && (
        <Disclosure
          label={moreLabel}
          open={open}
          onOpenChange={setOpen}
          className="ui-notice-summary__more"
        >
          <NoticeList>
            {rest.map((item) => (
              <li key={item.id}>
                <Notice tone={TONE[item.severity]}>{item.text}</Notice>
              </li>
            ))}
          </NoticeList>
        </Disclosure>
      )}
    </div>
  );
}
