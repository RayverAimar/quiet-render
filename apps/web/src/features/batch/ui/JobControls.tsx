import { plural } from "../../../i18n/catalog";
import { useT } from "../../../i18n/locale";
import { app } from "../../../i18n/messages/app";
import { Announcement, Button, type ButtonProps, type IconName, Notice } from "../../../ui";
import type { Job } from "../hooks/useJob";
import messages from "../messages";

interface JobControlsProps {
  readonly job: Job;
  /** Which of the jobs sharing `job` these controls start. */
  readonly id: string;
  readonly label: string;
  readonly icon: IconName;
  readonly variant?: ButtonProps["variant"];
  readonly disabled: boolean;
  readonly onStart: () => void;
  /** What the last finished run produced. */
  readonly report: string | undefined;
}

/** A start button that turns into a progress bar with a cancel button while the job runs. */
export function JobControls({
  job,
  id,
  label,
  icon,
  variant = "secondary",
  disabled,
  onStart,
  report,
}: JobControlsProps) {
  const t = useT();
  const state = job.state.status !== "idle" && job.state.id === id ? job.state : undefined;
  const running = state?.status === "running";
  const failed = state?.status === "failed";
  const cancelled = state?.status === "cancelled";
  const busy = job.state.status === "running";
  const count = running
    ? t(messages.keys.progress, { completed: state.completed, total: state.total })
    : "";
  const outcome = cancelled
    ? plural(t, state.total, messages.keys.cancelledOne, messages.keys.cancelledOther, {
        completed: state.completed,
        total: state.total,
      })
    : report;
  const announced = running
    ? plural(t, state.total, messages.keys.jobStartedOne, messages.keys.jobStartedOther)
    : failed
      ? t(messages.keys.jobFailed)
      : outcome;
  return (
    <div className="batch-job">
      {running ? (
        <div className="batch-job__running">
          <div className="batch-job__progress">
            <progress
              className="batch-progress"
              max={state.total}
              value={state.completed}
              aria-label={label}
            >
              {count}
            </progress>
            <span className="batch-job__count num" aria-hidden="true">
              {count}
            </span>
          </div>
          <Button icon="x" onClick={job.cancel}>
            {t(app.keys.cancel)}
          </Button>
        </div>
      ) : (
        <Button variant={variant} icon={icon} block disabled={disabled || busy} onClick={onStart}>
          {label}
        </Button>
      )}
      {failed ? (
        <Notice tone="danger">{t(messages.keys.jobFailed)}</Notice>
      ) : (
        <p className="batch-job__report" data-outcome={cancelled ? "cancelled" : undefined}>
          {running ? "" : outcome}
        </p>
      )}
      <Announcement message={announced} />
    </div>
  );
}
