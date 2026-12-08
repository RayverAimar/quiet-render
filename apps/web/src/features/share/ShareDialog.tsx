import { useMemo, useState } from "react";
import type { CurrentDesign } from "../../design/persistence";
import { formatNumber } from "../../i18n/define";
import { useT } from "../../i18n/locale";
import { app } from "../../i18n/messages/app";
import { Button, Dialog, Notice, Switch, TextField, useCopyText } from "../../ui";
import { isLongLink } from "./link";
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

const LENGTH_STEP = 100;

/** What the logo costs the link, said before it is switched on. */
function logoHint(
  t: ReturnType<typeof useT>,
  state: SmallLogoState,
  extra: number | undefined,
): string {
  if (state.status === "ready") {
    const { side, bytes } = state.small;
    if (extra !== undefined) {
      const chars = formatNumber(t.locale, Math.ceil(extra / LENGTH_STEP) * LENGTH_STEP);
      return t(messages.keys.includeLogoLength, { chars, size: side });
    }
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
  const smallLogo = small.status === "ready" ? small.small.logo : undefined;

  const plain = useMemo<SharedDesign>(
    () => ({ design: source.design, ...(withContent && content && { content }) }),
    [source.design, withContent, content],
  );
  const logoed = useMemo<SharedDesign>(
    () => (smallLogo ? { ...plain, logo: smallLogo } : plain),
    [plain, smallLogo],
  );
  const plainLink = useShareLink(plain);
  const logoLink = useShareLink(logoed);
  const logo = withLogo ? smallLogo : undefined;
  const link = logo ? logoLink : plainLink;
  const extra = smallLogo && plainLink && logoLink ? logoLink.length - plainLink.length : undefined;

  const copyText = useCopyText();

  return (
    <Dialog
      open
      onClose={onClose}
      title={t(messages.keys.shareTitle)}
      closeLabel={t(app.keys.close)}
      actions={
        <Button
          variant="primary"
          icon="copy"
          disabled={!link}
          onClick={() => {
            if (link) void copyText(link);
          }}
        >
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
            hint={logoHint(t, small, extra) || t(messages.keys.noLogoNote)}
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
        {link && isLongLink(link) && (
          <Notice tone="caution">{t(messages.keys.longLink, { count: link.length })}</Notice>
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
