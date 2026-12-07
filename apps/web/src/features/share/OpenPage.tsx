import { useEffect } from "react";
import { useLocation } from "../../app/router";
import type { MessageKey } from "../../i18n/define";
import { useT } from "../../i18n/locale";
import { Page, showToast } from "../../ui";
import { isBlank } from "../create/content/build";
import { CONTENT } from "../create/content/registry";
import { ContentReview } from "./ContentReview";
import type { ReadLinkResult } from "./link";
import messages from "./messages";
import { route } from "./messages/route";
import { openFragment, openShared } from "./open";
import { useSharedLink } from "./useSharedLink";
import "./share.css";

const FAILURES: Readonly<Record<Extract<ReadLinkResult, { ok: false }>["reason"], MessageKey>> = {
  invalid: messages.keys.failedInvalid,
  too_large: messages.keys.failedLarge,
  malformed: messages.keys.failedMalformed,
};

export default function OpenPage() {
  const t = useT();
  useLocation();
  const result = useSharedLink(openFragment(location.hash));
  const shared = result?.ok ? result.shared : undefined;
  const content =
    shared?.content && !isBlank(CONTENT[shared.content.type], shared.content.draft)
      ? shared.content
      : undefined;

  useEffect(() => {
    if (!result) return;
    if (!result.ok) {
      showToast({ message: t(FAILURES[result.reason]) });
      location.replace("#/");
    } else if (!content) {
      openShared(result.shared, false);
    }
  }, [result, content, t]);

  return (
    <Page
      title={t(route.keys.openTitle)}
      lead={shared && content ? t(messages.keys.openLead) : undefined}
      width="narrow"
    >
      {shared && content ? (
        <ContentReview shared={shared} content={content} />
      ) : (
        <p className="share-reading" aria-live="polite">
          {t(messages.keys.reading)}
        </p>
      )}
    </Page>
  );
}
