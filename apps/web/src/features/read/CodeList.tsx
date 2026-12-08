import { type ReactNode, useEffect, useRef } from "react";
import { useT } from "../../i18n/locale";
import { ActionGroup, Pill } from "../../ui";
import { type Analysis, analyzePayload, levelOf } from "./analyze";
import { KIND_LABELS, LEVELS } from "./labels";
import messages from "./messages";

const { keys } = messages;

/** A line that tells the codes apart without showing a password. */
function preview(analysis: Analysis): string | undefined {
  if (analysis.kind === "payment") return undefined;
  switch (analysis.summary?.kind) {
    case "wifi":
      return analysis.summary.network;
    case "event":
      return analysis.summary.title;
    case "vcard":
      return analysis.summary.name || analysis.summary.organization;
    default:
      return analysis.secret ? undefined : analysis.text;
  }
}

interface CodeListProps {
  readonly texts: readonly string[];
  readonly onPick: (index: number) => void;
  readonly again: ReactNode;
}

/** An image with several codes: each one listed with what it does, to be checked one by one. */
export function CodeList({ texts, onPick, again }: CodeListProps) {
  const t = useT();
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => title.current?.focus(), []);
  return (
    <section className="read-result" aria-labelledby="read-codes-title">
      <header className="read-result__header">
        <h2 ref={title} id="read-codes-title" className="read-result__title" tabIndex={-1}>
          {t(keys.foundMany, { count: texts.length })}
        </h2>
      </header>
      <p>{t(keys.foundManyLead)}</p>
      <ol className="read-codes">
        {texts.map((text, index) => {
          const analysis = analyzePayload(text);
          const level = LEVELS[levelOf(analysis)];
          const line = preview(analysis);
          return (
            <li key={text}>
              <button type="button" className="read-codes__item" onClick={() => onPick(index)}>
                <span className="read-codes__kind">
                  {t(keys.codeNumber, { number: index + 1 })} · {t(KIND_LABELS[analysis.kind])}
                </span>
                {line && <span className="read-codes__text">{line}</span>}
                <Pill tone={level.tone}>{t(level.label)}</Pill>
              </button>
            </li>
          );
        })}
      </ol>
      <ActionGroup>{again}</ActionGroup>
    </section>
  );
}
