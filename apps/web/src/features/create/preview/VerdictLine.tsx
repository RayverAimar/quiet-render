import type { CheckReport } from "@quiet-render/check";
import type { ReactNode } from "react";
import type { Content } from "../../../content/build";
import { sizeLabel } from "../../../design/output";
import { scanStatus } from "../../../design/status";
import type { Translate } from "../../../i18n/catalog";
import { formatList } from "../../../i18n/define";
import { useT } from "../../../i18n/locale";
import { cx } from "../../../lib/cx";
import { Button } from "../../../ui";
import { useSession } from "../editor/session";
import { useEditor } from "../editor/useEditor";
import { useUndoToast } from "../editor/useUndoToast";
import { widthForCode } from "../export/measure";
import messages from "../messages";
import { style } from "../messages/style";
import { hasCaption } from "../style/frame";
import { useMissingGlyphs } from "../style/useMissingGlyphs";
import { useFixes } from "./useFixes";
import "./preview.css";

function emptyHint(t: Translate, content: Content): string {
  if (content.missing.length > 0) {
    const fields = formatList(
      t.locale,
      content.missing.map((field) => t(field.label)),
    );
    return t(messages.keys.previewMissing, { fields });
  }
  if (content.issues.some((issue) => !issue.code.endsWith("required"))) {
    return t(messages.keys.previewInvalid);
  }
  return t(content.incomplete ? messages.keys.previewIncomplete : messages.keys.sampleHint);
}

/** The most useful fix, one tap away beside the verdict; the rest wait in the findings. */
function InlineFix({ report }: { readonly report: CheckReport }) {
  const t = useT();
  const undoToast = useUndoToast();
  const [fix] = useFixes(report);
  if (!fix) return null;
  return (
    <Button
      variant="ink"
      size="sm"
      icon="wand"
      className="create-verdict__fix"
      onClick={() => {
        fix.run();
        undoToast(t(messages.keys.fixApplied, { fix: fix.label }), "fix");
      }}
    >
      {fix.label}
    </Button>
  );
}

function VerdictRow({
  className,
  children,
}: {
  readonly className?: string;
  readonly children: ReactNode;
}) {
  return (
    <p className={cx("create-verdict__line", className)}>
      <span className="create-verdict__dot" aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}

/** A caption the typeface can't draw shows on the code itself, so it is said beside the verdict. */
function MissingGlyphs() {
  const t = useT();
  const { design } = useEditor();
  const { frame } = design;
  const missing = useMissingGlyphs(frame.text, frame.font, hasCaption(design));
  if (missing.length === 0) return null;
  return (
    <VerdictRow className="create-verdict__glyphs">
      {t(style.keys.frameTextMissingStage, { chars: missing.join(" ") })}
    </VerdictRow>
  );
}

interface VerdictProps {
  readonly content: Content;
  /** A design is being tried on: the verdict belongs to the real one, so it steps aside. */
  readonly peeking: boolean;
  readonly onFindings: () => void;
  /** Opens the export size, where "safe from" meets the file's real width. */
  readonly onSize: () => void;
}

/** The scan check in one calm line: a dot, a few words, and where it helps, one fix. */
export function VerdictLine({ content, peeking, onFindings, onSize }: VerdictProps) {
  const t = useT();
  const session = useSession();
  const { output } = useEditor();
  const { qr, check } = session;
  if (peeking) {
    return (
      <div className="create-verdict" data-tone="sample">
        <VerdictRow>
          <strong>{t(messages.keys.peeking)}</strong>{" "}
          <span className="create-verdict__why">{t(messages.keys.peekingHint)}</span>
        </VerdictRow>
      </div>
    );
  }
  const status = qr.status === "empty" ? undefined : scanStatus(t, check, session);
  if (!status) {
    return (
      <div className="create-verdict" data-tone="sample">
        {!content.refused && qr.status === "empty" && (
          <VerdictRow>
            <strong>{t(messages.keys.sampleLabel)}</strong> {emptyHint(t, content)}
          </VerdictRow>
        )}
      </div>
    );
  }
  const report = check.status === "done" ? check.report : undefined;
  const print = report?.print;
  const safeFrom =
    print?.status === "estimated" && qr.info
      ? sizeLabel(t, output, widthForCode(print.estimate.minSideCm * 10, output, qr.info))
      : undefined;
  return (
    <div
      className="create-verdict"
      data-tone={status.tone}
      data-stale={status.stale || undefined}
      aria-busy={check.status === "checking"}
    >
      <VerdictRow>
        {status.tone === "busy" || status.stale ? (
          <span className="create-verdict__label">{status.text}</span>
        ) : (
          <button type="button" className="create-verdict__label" onClick={onFindings}>
            {status.text}
          </button>
        )}{" "}
        {status.detail && <span className="create-verdict__why">{status.detail}</span>}
        {!status.detail && safeFrom && (
          <button type="button" className="create-verdict__size" onClick={onSize}>
            {t(messages.keys.safeFrom, { side: safeFrom })}
          </button>
        )}
      </VerdictRow>
      {report && report.verdict.level !== "green" && <InlineFix report={report} />}
      <MissingGlyphs />
    </div>
  );
}
