import type { LabCaseId } from "@quiet-render/check";
import { useT } from "../../i18n/locale";
import { labCases } from "../../i18n/messages/check";
import messages from "./messages";

const LAB_TESTS = Object.keys(labCases.keys).filter((id): id is LabCaseId => id !== "clean");

export function ScanCheck() {
  const t = useT();
  return (
    <>
      <p>{t(messages.keys.checkBody, { total: LAB_TESTS.length })}</p>
      <ul className="about__tests">
        {LAB_TESTS.map((id) => (
          <li key={id}>{t(labCases.keys[id])}</li>
        ))}
      </ul>
      <p>{t(messages.keys.checkStatic)}</p>
      <h3 className="about__subheading">{t(messages.keys.limitsTitle)}</h3>
      <p>{t(messages.keys.limitsBody)}</p>
    </>
  );
}
