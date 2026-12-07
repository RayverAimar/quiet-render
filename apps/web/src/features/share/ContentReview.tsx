import { useMemo } from "react";
import { useQr } from "../../engine/useQr";
import { useT } from "../../i18n/locale";
import { useObjectUrl } from "../../lib/useObjectUrl";
import { ActionGroup, Button, CodeImage, Notice } from "../../ui";
import { buildContent, hasDanger, visibleFields } from "../create/content/build";
import { IssueList } from "../create/content/IssueList";
import { CONTENT } from "../create/content/registry";
import { WarningList } from "../create/content/WarningList";
import { RevealedText } from "../read/RevealedText";
import messages from "./messages";
import { openShared } from "./open";
import type { SharedContent, SharedDesign } from "./shared";

// Tells whoever typed the link what we changed; the recipient typed nothing.
const TYPING_NOTES: ReadonlySet<string> = new Set(["url.scheme_added"]);

interface ContentReviewProps {
  readonly shared: SharedDesign;
  readonly content: SharedContent;
}

/** Content from a link is someone else's: it is shown, with its warnings, before it is opened. */
export function ContentReview({ shared, content }: ContentReviewProps) {
  const t = useT();
  const spec = CONTENT[content.type];
  const built = useMemo(() => buildContent(spec, content.draft), [spec, content.draft]);
  const qr = useQr(built.payload, shared.design, { logo: shared.logo });
  const src = useObjectUrl(qr.svg);
  // A payment code is refused, never shown back, and its one notice is refusedNote.
  const shown = built.refused ? [] : visibleFields(spec, content.draft);
  const fields = shown.flatMap((field) => {
    const value = content.draft[field.key];
    if (typeof value !== "string" || value.trim() === "" || field.kind === "password") return [];
    const option = field.options?.find((candidate) => candidate.value === value);
    return [{ key: field.key, label: t(field.label), value: option ? t(option.label) : value }];
  });
  const hasSecrets = spec.fields.some((field) => field.kind === "password");
  // Fields left empty (a WiFi password never travels) can be filled in Create; anything else can't.
  const empty = new Set(built.missing.map((field) => field.key));
  const problems = built.refused ? [] : built.issues.filter((issue) => !empty.has(issue.field));
  const blocked = built.refused || problems.length > 0;
  const cautious = blocked || hasDanger(built);
  const designOnly = (
    <Button variant={cautious ? "primary" : "secondary"} onClick={() => openShared(shared, false)}>
      {t(messages.keys.designOnly)}
    </Button>
  );
  const withContent = !blocked && (
    <Button variant={cautious ? "secondary" : "primary"} onClick={() => openShared(shared, true)}>
      {t(messages.keys.withContent)}
    </Button>
  );

  return (
    <div className="share-review">
      {src && (
        <div className="share-review__stage">
          <CodeImage
            design={shared.design}
            className="share-review__code"
            src={src}
            alt={t(messages.keys.previewAlt)}
          />
        </div>
      )}
      <section className="share-review__content" aria-labelledby="share-review-heading">
        <h2 id="share-review-heading" className="share-review__heading">
          {t(messages.keys.contentHeading)}
        </h2>
        <p className="share-review__type">
          {t(messages.keys.contentType, { type: t(spec.label) })}
        </p>
        {fields.length > 0 && (
          <dl className="share-review__fields">
            {fields.map((field) => (
              <div key={field.key} className="share-review__field">
                <dt>{field.label}</dt>
                <dd className="num">
                  <RevealedText text={field.value} />
                </dd>
              </div>
            ))}
          </dl>
        )}
        <IssueList issues={problems} />
        <WarningList warnings={built.warnings.filter((w) => !TYPING_NOTES.has(w.code))} />
        {hasSecrets && <Notice tone="info">{t(messages.keys.noSecrets)}</Notice>}
        {built.refused && <Notice tone="danger">{t(messages.keys.refusedNote)}</Notice>}
        {!built.refused && blocked && <Notice tone="danger">{t(messages.keys.blockedNote)}</Notice>}
        {!blocked && <Notice tone="info">{t(messages.keys.keepNote)}</Notice>}
      </section>
      <ActionGroup align="end">
        {!cautious && withContent}
        {designOnly}
        {cautious && withContent}
      </ActionGroup>
    </div>
  );
}
