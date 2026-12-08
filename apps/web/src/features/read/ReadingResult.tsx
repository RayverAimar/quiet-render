import { type ReactNode, useEffect, useId, useMemo, useRef, useState } from "react";
import { hrefFor } from "../../app/router";
import { useT } from "../../i18n/locale";
import { editorInbox } from "../../lib/editorInbox";
import { ActionGroup, Button, Disclosure, Notice, Pill, useCopyText } from "../../ui";
import {
  type Analysis,
  analyzePayload,
  asksBeforeOpening,
  leadsSomewhere,
  levelOf,
} from "./analyze";
import { ContentText } from "./ContentText";
import { Findings } from "./Findings";
import { HostName } from "./HostName";
import { KIND_LABELS, LEVELS } from "./labels";
import messages from "./messages";
import { OpenLinkDialog, openLink } from "./OpenLinkDialog";
import { Summary } from "./Summary";

const { keys } = messages;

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
  const [raw, setRaw] = useState(false);
  const copyText = useCopyText();
  const level = levelOf(analysis);
  const { link, embedded, hidden, opens } = analysis;
  return (
    <>
      <section className="read-content" aria-labelledby="read-content-label">
        <h3 id="read-content-label" className="read-content__label">
          {t(keys.contentLabel)}
        </h3>
        {analysis.summary ? (
          <>
            <Summary summary={analysis.summary} />
            <Disclosure label={t(keys.rawContent)} open={raw} onOpenChange={setRaw}>
              <ContentText text={analysis.text} secret={analysis.secret} />
            </Disclosure>
          </>
        ) : (
          <ContentText text={analysis.text} secret={analysis.secret} />
        )}
      </section>
      {link && (
        <p className="read-goes">
          <span className="read-goes__label">{t(keys.goesTo)}</span>
          <span className="read-goes__host">
            <HostName host={link.displayHost} />
          </span>
        </p>
      )}
      <Findings hidden={hidden} link={link} embedded={embedded} opens={opens} />
      {level === "clear" && leadsSomewhere(analysis) && (
        <Notice tone="info">{t(keys.levelClearNote)}</Notice>
      )}
      <ActionGroup>
        {link && (
          <Button
            variant={level === "clear" ? "primary" : "secondary"}
            icon="link"
            onClick={() => (asksBeforeOpening(level) ? setOpening(true) : openLink(link))}
          >
            {t(keys.openLink)}
          </Button>
        )}
        <Button icon="copy" onClick={() => void copyText(analysis.text)}>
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
  /** Back to the other codes the image held, when it held more than one. */
  readonly back?: ReactNode;
}

/** What a decoded code does, what in it looks risky, and what can be done with it. */
export function ReadingResult({ text, onReset, back }: ReadingResultProps) {
  const t = useT();
  const analysis = useMemo(() => analyzePayload(text), [text]);
  const level = LEVELS[levelOf(analysis)];
  const levelId = useId();
  const again = (
    <>
      {back}
      <Button variant="ghost" icon="refresh" onClick={onReset}>
        {t(keys.readAnother)}
      </Button>
    </>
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
          <Notice tone="danger">
            {t(analysis.link ? keys.paymentLinkNote : keys.paymentNote)}
          </Notice>
          <ActionGroup>{again}</ActionGroup>
        </>
      ) : (
        <Content analysis={analysis} again={again} />
      )}
    </section>
  );
}
