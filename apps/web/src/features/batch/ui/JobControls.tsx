import { useT } from "../../../i18n/locale";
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
  const busy = job.state.status === "running";
  const count = running
    ? t(messages.keys.progress, { completed: state.completed, total: state.total })
    : "";
  const announced = running
    ? t(messages.keys.jobStarted, { total: state.total })
    : failed
      ? t(messages.keys.jobFailed)
      : report;
  return (
    <div className="batch-job">
      {running ? (
        <>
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
            {t(messages.keys.cancel)}
          </Button>
        </>
      ) : (
        <>
          <Button variant={variant} icon={icon} block disabled={disabled || busy} onClick={onStart}>
            {label}
          </Button>
          {failed && <Notice tone="danger">{t(messages.keys.jobFailed)}</Notice>}
          {!failed && report && <p className="batch-job__report">{report}</p>}
        </>
      )}
      <Announcement message={announced} />
    </div>
  );
}
