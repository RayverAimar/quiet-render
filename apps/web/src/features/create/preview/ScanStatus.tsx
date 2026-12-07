import { useT } from "../../../i18n/locale";
import { Announcement, Pill } from "../../../ui";
import { useSession } from "../editor/session";
import { LabScore } from "./LabScore";
import { scanStatus, settledVerdict } from "./status";

/** The verdict pill under the preview; tapping it opens the findings and their fixes. */
export function ScanStatus({ onOpen }: { readonly onOpen: () => void }) {
  const t = useT();
  const { check, risky } = useSession();
  const status = scanStatus(t, check, risky);
  return (
    <div className="create-status" aria-busy={check.status === "checking"}>
      {status && (
        <Pill tone={status.tone} onClick={onOpen}>
          {status.text}
        </Pill>
      )}
      <Announcement message={settledVerdict(t, check, risky)} />
    </div>
  );
}

/** What backs the pill: why it is not green, the lab score and the smallest print size. */
export function ScanSummary() {
  const t = useT();
  const { check, risky } = useSession();
  const detail = scanStatus(t, check, risky)?.detail;
  return (
    <div className="create-summary">
      {detail && <p className="create-summary__detail">{detail}</p>}
      {check.status === "done" && <LabScore report={check.report} />}
    </div>
  );
}
