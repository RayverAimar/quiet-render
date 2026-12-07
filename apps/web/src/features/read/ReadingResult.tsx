import { type ReactNode, useEffect, useId, useMemo, useRef, useState } from "react";
import { hrefFor } from "../../app/router";
import { useT } from "../../i18n/locale";
import { editorInbox } from "../../lib/editorInbox";
import { ActionGroup, Button, Notice, Pill, showToast } from "../../ui";
import { type Analysis, analyzePayload, levelOf } from "./analyze";
import { Findings } from "./Findings";
import { KIND_LABELS, LEVELS } from "./labels";
import messages from "./messages";
import { OpenLinkDialog } from "./OpenLinkDialog";
import { RevealedText } from "./RevealedText";

const { keys } = messages;

function useCopy(text: string): () => void {
  const t = useT();
  return () => {
    navigator.clipboard.writeText(text).then(
      () => showToast({ message: t(keys.copied) }),
      () => showToast({ message: t(keys.copyFailed) }),
    );
  };
}

function openInEditor(text: string): void {
  editorInbox.set(text);
  location.assign(hrefFor("/"));
}

interface ContentProps {
  readonly analysis: Exclude<Analysis, { kind: "payment" }>;
  readonly again: ReactNode;
}

function Content({ analysis, again }: ContentProps) {
  const t = useT();
  const [opening, setOpening] = useState(false);
  const copy = useCopy(analysis.text);
  const level = levelOf(analysis);
  const { link, embedded, hidden } = analysis;
  return (
    <>
      <section className="read-content" aria-labelledby="read-content-label">
        <h3 id="read-content-label" className="read-content__label">
          {t(keys.contentLabel)}
        </h3>
        <pre className="read-content__text">
          <RevealedText text={analysis.text} />
        </pre>
      </section>
      <Findings hidden={hidden} link={link} embedded={embedded} />
      {level === "clear" && <Notice tone="info">{t(keys.levelClearNote)}</Notice>}
      <ActionGroup>
        {link && (
          <Button
            variant={level === "clear" ? "primary" : "secondary"}
            icon="link"
            onClick={() => setOpening(true)}
          >
            {t(keys.openLink)}
          </Button>
        )}
        <Button icon="copy" onClick={copy}>
          {t(keys.copy)}
        </Button>
        <Button icon="qr" onClick={() => openInEditor(analysis.text)}>
          {t(keys.useInEditor)}
        </Button>
        {again}
      </ActionGroup>
      {link && (
        <OpenLinkDialog
          link={link}
          hidden={hidden}
          level={level}
          open={opening}
          onClose={() => setOpening(false)}
        />
      )}
    </>
  );
}

interface ReadingResultProps {
  readonly text: string;
  readonly onReset: () => void;
}

/** What a decoded code does, what in it looks risky, and what can be done with it. */
export function ReadingResult({ text, onReset }: ReadingResultProps) {
  const t = useT();
  const analysis = useMemo(() => analyzePayload(text), [text]);
  const level = LEVELS[levelOf(analysis)];
  const levelId = useId();
  const again = (
    <Button variant="ghost" icon="refresh" onClick={onReset}>
      {t(keys.readAnother)}
    </Button>
  );
  const title = useRef<HTMLHeadingElement>(null);
  // The picker that held focus is gone; the result takes it so the verdict is heard.
  useEffect(() => title.current?.focus(), []);
  return (
    <section className="read-result" aria-labelledby="read-result-title">
      <header className="read-result__header">
        <h2
          ref={title}
          id="read-result-title"
          className="read-result__title"
          tabIndex={-1}
          aria-describedby={levelId}
        >
          {t(KIND_LABELS[analysis.kind])}
        </h2>
        <span id={levelId}>
          <Pill tone={level.tone}>{t(level.label)}</Pill>
        </span>
      </header>
      {analysis.kind === "payment" ? (
        <>
          <Notice tone="danger">{t(keys.paymentNote)}</Notice>
          <ActionGroup>{again}</ActionGroup>
        </>
      ) : (
        <Content analysis={analysis} again={again} />
      )}
    </section>
  );
}
