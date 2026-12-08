import { type Content, hasDanger } from "../../../content/build";
import { IssueList } from "../../../content/IssueList";
import { content as messages } from "../../../content/messages";
import type { ContentSpec } from "../../../content/spec";
import { WarningList } from "../../../content/WarningList";
import { useT } from "../../../i18n/locale";
import "./content.css";

interface ContentNoticesProps {
  readonly spec: ContentSpec;
  readonly content: Content;
  readonly acknowledged: boolean;
  readonly onAcknowledge: (acknowledged: boolean) => void;
  /** Lets Download send focus to the acknowledgement. */
  readonly acknowledgeId?: string;
}

/** What is not about one field: the refusal, whole-payload problems and the risk acknowledgement. */
export function ContentNotices({
  spec,
  content,
  acknowledged,
  onAcknowledge,
  acknowledgeId,
}: ContentNoticesProps) {
  const t = useT();
  if (content.refused) {
    return (
      <section className="content-refusal" role="alert">
        <h2 className="content-refusal__title">{t(messages.keys.refusedTitle)}</h2>
        <p>{t(messages.keys.refusedBody)}</p>
        <p>{t(messages.keys.refusedNext)}</p>
      </section>
    );
  }
  const keys = new Set(spec.fields.map((field) => field.key));
  const general = content.issues.filter((issue) => !keys.has(issue.field));
  const loose = content.warnings.filter((warning) => !keys.has(warning.field));
  return (
    <>
      <IssueList issues={general} />
      <WarningList warnings={loose} />
      {hasDanger(content) && (
        <label className="content-acknowledge" data-toast-avoid>
          <input
            id={acknowledgeId}
            type="checkbox"
            checked={acknowledged}
            onChange={(event) => onAcknowledge(event.target.checked)}
          />
          <span>{t(messages.keys.acknowledge)}</span>
        </label>
      )}
    </>
  );
}
