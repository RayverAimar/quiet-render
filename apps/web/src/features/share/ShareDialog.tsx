import { useMemo, useState } from "react";
import { useT } from "../../i18n/locale";
import { app } from "../../i18n/messages/app";
import { Button, Dialog, Notice, Switch, showToast, TextField } from "../../ui";
import type { CurrentDesign } from "./createState";
import messages from "./messages";
import { type SharedContent, type SharedDesign, shareableContent } from "./shared";
import { type SmallLogoState, useShareLink, useSmallLogo } from "./useShareLink";
import "./share.css";

interface ShareDialogProps {
  readonly source: CurrentDesign;
  /** Content belongs to the design open in Create; only that one offers it. */
  readonly offerContent?: boolean;
  /** The content that may go in the link; without it, or when Create would not encode it, the offer stays off. */
  readonly content?: SharedContent | undefined;
  readonly onClose: () => void;
}

function contentHint(given: SharedContent | undefined, shareable: SharedContent | undefined) {
  if (shareable) return messages.keys.includeContentHint;
  return given ? messages.keys.includeContentInvalid : messages.keys.includeContentOff;
}

function logoHint(t: ReturnType<typeof useT>, state: SmallLogoState): string {
  if (state.status === "ready") {
    const { side, bytes } = state.small;
    return t(messages.keys.includeLogoHint, { size: side, kb: Math.round(bytes / 102.4) / 10 });
  }
  return state.status === "too_large" ? t(messages.keys.includeLogoTooBig) : "";
}

export function ShareDialog({
  source,
  offerContent = false,
  content: given,
  onClose,
}: ShareDialogProps) {
  const t = useT();
  const content = useMemo(() => shareableContent(given), [given]);
  const [withContent, setWithContent] = useState(false);
  const [withLogo, setWithLogo] = useState(false);
  const small = useSmallLogo(source.logo);
  const logo = withLogo && small.status === "ready" ? small.small.logo : undefined;

  const shared = useMemo<SharedDesign>(
    () => ({
      design: source.design,
      ...(withContent && content && { content }),
      ...(logo && { logo }),
    }),
    [source.design, withContent, content, logo],
  );
  const link = useShareLink(shared);

  async function copy(): Promise<void> {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      showToast({ message: t(messages.keys.copied) });
    } catch {
      showToast({ message: t(messages.keys.copyFailed) });
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={t(messages.keys.shareTitle)}
      closeLabel={t(app.keys.close)}
      actions={
        <Button variant="primary" icon="copy" disabled={!link} onClick={() => void copy()}>
          {t(messages.keys.copy)}
        </Button>
      }
    >
      <div className="share-dialog">
        <p className="share-dialog__lead">{t(messages.keys.shareLead)}</p>
        {offerContent && (
          <Switch
            label={t(messages.keys.includeContent)}
            hint={t(contentHint(given, content))}
            checked={withContent && Boolean(content)}
            disabled={!content}
            onCheckedChange={setWithContent}
          />
        )}
        {source.logo && (
          <Switch
            label={t(messages.keys.includeLogo)}
            hint={logoHint(t, small) || t(messages.keys.noLogoNote)}
            checked={Boolean(logo)}
            disabled={small.status !== "ready"}
            onCheckedChange={setWithLogo}
          />
        )}
        {withContent && content ? (
          <Notice tone="caution">{t(messages.keys.contentWarning)}</Notice>
        ) : (
          <Notice tone="info">{t(messages.keys.styleOnly)}</Notice>
        )}
        <TextField
          label={t(messages.keys.linkLabel)}
          value={link ?? ""}
          onValueChange={() => {}}
          readOnly
          mono
          className="share-dialog__link"
          onFocus={(event) => event.currentTarget.select()}
        />
      </div>
    </Dialog>
  );
}
