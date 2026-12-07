import { useQr } from "../../../engine/useQr";
import type { Translate } from "../../../i18n/catalog";
import { formatList } from "../../../i18n/define";
import { useT } from "../../../i18n/locale";
import { useObjectUrl } from "../../../lib/useObjectUrl";
import { CodeImage, Notice } from "../../../ui";
import type { Content } from "../content/build";
import { purposeOf } from "../editor/output";
import { useSession } from "../editor/session";
import { useEditor } from "../editor/useEditor";
import messages from "../messages";
import { SAMPLE_PAYLOAD } from "./sample";

function emptyMessage(t: Translate, content: Content): string {
  if (content.refused) return t(messages.keys.previewRefused);
  if (content.missing.length > 0) {
    const fields = formatList(
      t.locale,
      content.missing.map((field) => t(field.label)),
    );
    return t(messages.keys.previewMissing, { fields });
  }
  return t(content.incomplete ? messages.keys.previewIncomplete : messages.keys.previewEmpty);
}

/** The design drawn with an example link, labelled as such, while there is no content yet. */
function SampleCode() {
  const t = useT();
  const { design, output, logo } = useEditor();
  const src = useObjectUrl(useQr(SAMPLE_PAYLOAD, design, { purpose: purposeOf(output), logo }).svg);
  return (
    <figure className="create-preview__sample">
      {src && (
        <CodeImage
          design={design}
          className="create-preview__code"
          src={src}
          alt={t(messages.keys.previewSampleAlt)}
        />
      )}
      <figcaption className="create-preview__caption">{t(messages.keys.previewSample)}</figcaption>
    </figure>
  );
}

interface PreviewProps {
  readonly content: Content;
  /** A small copy beside the verdict, for when the main one is out of sight; decorative. */
  readonly compact?: boolean;
  /** Without content, shows the design on an example link instead of the empty message. */
  readonly sample?: boolean;
}

/** The code in a stage of fixed size: whatever the design does, nothing around it moves. */
export function Preview({ content, compact = false, sample = false }: PreviewProps) {
  const t = useT();
  const { qr, alt } = useSession();
  const { design } = useEditor();
  const src = useObjectUrl(qr.svg);
  const problem =
    qr.status === "too_long"
      ? messages.keys.tooLong
      : qr.status === "failed"
        ? messages.keys.renderFailed
        : undefined;
  return (
    <div
      className={compact ? "create-preview create-preview--compact" : "create-preview"}
      data-status={qr.status}
    >
      {src ? (
        <CodeImage
          design={design}
          className="create-preview__code"
          src={src}
          alt={compact ? "" : alt}
        />
      ) : compact ? null : problem ? (
        <Notice tone="danger">{t(problem)}</Notice>
      ) : sample && qr.status === "empty" ? (
        <SampleCode />
      ) : (
        <p className="create-preview__empty">{emptyMessage(t, content)}</p>
      )}
    </div>
  );
}
