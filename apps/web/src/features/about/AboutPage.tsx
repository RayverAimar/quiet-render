import { useT } from "../../i18n/locale";
import { useOfflineReady } from "../../pwa/offline";
import { Icon, Page } from "../../ui";
import { Credits } from "./Credits";
import messages from "./messages";
import { route } from "./messages/route";
import { ScanCheck } from "./ScanCheck";
import { Section } from "./Section";
import "./about.css";

const { keys } = messages;

const WHERE = [
  [keys.whereEncode, keys.whereEncodeBody],
  [keys.whereCheck, keys.whereCheckBody],
  [keys.whereSaved, keys.whereSavedBody],
  [keys.whereShare, keys.whereShareBody],
  [keys.whereServer, keys.whereServerBody],
] as const;

const SUMMARY = [keys.summaryLocal, keys.summaryTracking, keys.summaryOffline] as const;

const VERIFY = [keys.verifyNetwork, keys.verifyOffline, keys.verifyPolicy] as const;

export default function AboutPage() {
  const t = useT();
  const offline = useOfflineReady();
  return (
    <Page title={t(route.keys.title)} lead={t(keys.lead)}>
      <div className="about">
        <ul className="about__summary">
          {SUMMARY.map((line) => (
            <li key={line}>
              <Icon name="check" size={20} className="about__summary-icon" />
              {t(line)}
            </li>
          ))}
        </ul>
        <Section title={t(keys.localTitle)}>
          <p>{t(keys.localBody)}</p>
        </Section>
        <Section title={t(keys.whereTitle)}>
          <dl className="about__where">
            {WHERE.map(([term, detail]) => (
              <div key={term} className="about__where-row">
                <dt>{t(term)}</dt>
                <dd>{t(detail)}</dd>
              </div>
            ))}
          </dl>
        </Section>
        <Section title={t(keys.checkTitle)}>
          <ScanCheck />
        </Section>
        <Section title={t(keys.offlineTitle)}>
          <p>{t(keys.offlineBody)}</p>
          {offline && <p className="about__meta">{t(keys.offlineReady)}</p>}
        </Section>
        <Section title={t(keys.paymentTitle)}>
          <p>{t(keys.paymentBody)}</p>
          <p className="about__meta">{t(keys.paymentNote)}</p>
        </Section>
        <Section title={t(keys.verifyTitle)}>
          <ol className="about__steps">
            {VERIFY.map((step) => (
              <li key={step}>{t(step)}</li>
            ))}
          </ol>
        </Section>
        <Section title={t(keys.creditsTitle)}>
          <Credits />
        </Section>
      </div>
    </Page>
  );
}
