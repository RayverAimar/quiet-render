import { useLayoutEffect, useRef, useState } from "react";
import { useT } from "../../i18n/locale";
import { cx } from "../../lib/cx";
import { Button } from "../../ui";
import type { Secret } from "./analyze";
import messages from "./messages";
import { RevealedText } from "./RevealedText";

const { keys } = messages;

interface ContentTextProps {
  readonly text: string;
  readonly secret: Secret | undefined;
}

/** The decoded text, folded with a fade when long, a password masked until asked for. */
export function ContentText({ text, secret }: ContentTextProps) {
  const t = useT();
  const box = useRef<HTMLPreElement>(null);
  const [long, setLong] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [showSecret, setShowSecret] = useState(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the text is what changes the height
  useLayoutEffect(() => {
    const element = box.current;
    if (element) setLong(element.scrollHeight > element.clientHeight + 1);
  }, [text]);
  return (
    <>
      <pre
        ref={box}
        className={cx(
          "read-content__text",
          long && !expanded && "read-content__text--folded",
          expanded && "read-content__text--open",
        )}
      >
        <RevealedText text={text} secret={secret} showSecret={showSecret} />
      </pre>
      {(long || secret) && (
        <div className="read-content__tools">
          {secret && (
            <Button size="sm" variant="ghost" onClick={() => setShowSecret(!showSecret)}>
              {t(showSecret ? keys.hideSecret : keys.showSecret)}
            </Button>
          )}
          {long && (
            <Button
              size="sm"
              variant="ghost"
              aria-expanded={expanded}
              onClick={() => setExpanded(!expanded)}
            >
              {t(expanded ? keys.showLess : keys.showAll)}
            </Button>
          )}
        </div>
      )}
    </>
  );
}
