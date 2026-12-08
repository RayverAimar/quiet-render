import type { Design } from "@quiet-render/render";
import type { Content } from "../../../content/build";
import { content as contentMessages } from "../../../content/messages";
import { purposeOf } from "../../../design/output";
import { useSvgUrl } from "../../../engine/renderCache";
import { useQr } from "../../../engine/useQr";
import { useT } from "../../../i18n/locale";
import { CodeImage, Notice } from "../../../ui";
import { useSession } from "../editor/session";
import { useEditor } from "../editor/useEditor";
import messages from "../messages";
import type { PeekImage } from "./peek";
import { SAMPLE_PAYLOAD } from "./sample";
import { useCrossFade } from "./useCrossFade";
import "./preview.css";

interface CodeLayersProps {
  readonly design: Design;
  readonly svg: string;
  readonly alt: string;
  readonly instant: boolean;
  readonly className: string;
}

/** The code, cross-fading from the previous one on a deliberate change and switching at once on a peek. */
function CodeLayers({ design, svg, alt, instant, className }: CodeLayersProps) {
  const { leaving, onLeft } = useCrossFade({ svg, design }, instant);
  const url = useSvgUrl(svg);
  const leavingUrl = useSvgUrl(leaving?.svg);
  return (
    <div className="create-preview__layers">
      <CodeImage design={design} className={className} src={url} alt={alt} />
      {leaving && leavingUrl && (
        <CodeImage
          design={leaving.design}
          className={`${className} create-preview__code--leaving`}
          src={leavingUrl}
          alt=""
          onAnimationEnd={onLeft}
        />
      )}
    </div>
  );
}

/** The design drawn with an example link while there is no content yet: never an empty box. */
function SampleCode({ invalid }: { readonly invalid: boolean }) {
  const t = useT();
  const { design, output, logo } = useEditor();
  const { svg } = useQr(SAMPLE_PAYLOAD, design, { purpose: purposeOf(output), logo });
  return svg ? (
    <CodeLayers
      design={design}
      svg={svg}
      alt={t(messages.keys.previewSampleAlt)}
      instant={false}
      className={`create-preview__code create-preview__code--sample${invalid ? " create-preview__code--invalid" : ""}`}
    />
  ) : null;
}

interface PreviewProps {
  readonly content: Content;
  /** A design being tried on, drawn instead of the real one until the pointer leaves it. */
  readonly peek?: PeekImage | undefined;
}

/** The code as the hero of the stage; whatever the design does, the stage around it stays put. */
export function Preview({ content, peek }: PreviewProps) {
  const t = useT();
  const { qr, alt } = useSession();
  const { design } = useEditor();
  const svg = peek?.svg ?? qr.svg;
  const problem =
    qr.status === "too_long"
      ? messages.keys.tooLong
      : qr.status === "failed"
        ? messages.keys.renderFailed
        : undefined;
  return (
    <div className="create-preview" data-status={qr.status} data-peek={peek !== undefined}>
      {svg ? (
        <CodeLayers
          design={peek?.design ?? design}
          svg={svg}
          alt={alt}
          instant={peek !== undefined}
          className="create-preview__code"
        />
      ) : problem ? (
        <Notice tone="danger">{t(problem)}</Notice>
      ) : content.refused ? (
        <p className="create-preview__empty">
          <strong>{t(contentMessages.keys.refusedTitle)}.</strong>{" "}
          {t(contentMessages.keys.refusedNext)}
        </p>
      ) : (
        <SampleCode invalid={content.incomplete} />
      )}
    </div>
  );
}
