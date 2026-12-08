import type { EventMoment, WifiSecurity } from "@quiet-render/payloads";
import { type ReactNode, useState } from "react";
import type { Translate } from "../../i18n/catalog";
import { formatDate, type Locale, type MessageKey } from "../../i18n/define";
import { useT } from "../../i18n/locale";
import { Button } from "../../ui";
import type { Summary as SummaryData } from "./analyze";
import messages from "./messages";
import { RevealedText } from "./RevealedText";

const { keys } = messages;

const SECURITY: Readonly<Record<WifiSecurity, MessageKey>> = {
  WPA: keys.securityWpa,
  WPA2: keys.securityWpa,
  WPA3: keys.securityWpa3,
  WEP: keys.securityWep,
  nopass: keys.securityOpen,
};

function toDate({ date, time = "00:00" }: EventMoment): Date {
  const [year = 0, month = 1, day = 1] = date.split("-").map(Number);
  const [hours = 0, minutes = 0, seconds = 0] = time.split(":").map(Number);
  return new Date(Date.UTC(year, month - 1, day, hours, minutes, seconds));
}

/** "15 ene 2027, 15:00 – 18:00", in this phone's zone when the code pins one. */
function eventWhen(locale: Locale, summary: Extract<SummaryData, { kind: "event" }>): string {
  const options: Intl.DateTimeFormatOptions = {
    dateStyle: "medium",
    ...(!summary.allDay && { timeStyle: "short" }),
    // Wall-clock times are kept in a UTC frame; UTC ones are shown in this device's zone.
    ...(!summary.utc && { timeZone: "UTC" }),
  };
  return formatDate(locale, toDate(summary.start), options, summary.end && toDate(summary.end));
}

function Row({ label, children }: { readonly label: string; readonly children: ReactNode }) {
  return (
    <>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </>
  );
}

function Secret({
  value,
  shown,
  t,
}: {
  readonly value: string;
  readonly shown: boolean;
  readonly t: Translate;
}) {
  return shown ? (
    <span className="read-summary__mask">
      <RevealedText text={value} />
    </span>
  ) : (
    <span className="read-summary__mask" role="img" aria-label={t(keys.secretMask)}>
      {"•".repeat(8)}
    </span>
  );
}

function rows(t: Translate, summary: SummaryData, showSecret: boolean): ReactNode {
  switch (summary.kind) {
    case "wifi":
      return (
        <>
          <Row label={t(keys.summaryNetwork)}>
            <RevealedText text={summary.network} />
          </Row>
          <Row label={t(keys.summarySecurity)}>{t(SECURITY[summary.security])}</Row>
          <Row label={t(keys.summaryPassword)}>
            {summary.password ? (
              <Secret value={summary.password} shown={showSecret} t={t} />
            ) : (
              t(keys.summaryNoPassword)
            )}
          </Row>
        </>
      );
    case "event":
      return (
        <>
          <Row label={t(keys.summaryEvent)}>
            <RevealedText text={summary.title} />
          </Row>
          <Row label={t(keys.summaryWhen)}>{eventWhen(t.locale, summary)}</Row>
          {summary.location && (
            <Row label={t(keys.summaryPlace)}>
              <RevealedText text={summary.location} />
            </Row>
          )}
        </>
      );
    case "vcard":
      return (
        <>
          {summary.name && (
            <Row label={t(keys.summaryName)}>
              <RevealedText text={summary.name} />
            </Row>
          )}
          {summary.organization && (
            <Row label={t(keys.summaryCompany)}>
              <RevealedText text={summary.organization} />
            </Row>
          )}
          {summary.phones.map((phone) => (
            <Row key={`tel ${phone}`} label={t(keys.summaryPhone)}>
              {phone}
            </Row>
          ))}
          {summary.emails.map((email) => (
            <Row key={`mail ${email}`} label={t(keys.summaryEmail)}>
              <RevealedText text={email} />
            </Row>
          ))}
        </>
      );
  }
}

/** The fields of a WiFi network, event or contact, read out instead of left in raw text. */
export function Summary({ summary }: { readonly summary: SummaryData }) {
  const t = useT();
  const [showSecret, setShowSecret] = useState(false);
  const wifi = summary.kind === "wifi" ? summary : undefined;
  return (
    <>
      <dl className="read-summary">{rows(t, summary, showSecret)}</dl>
      {wifi?.password && (
        <div className="read-content__tools">
          <Button size="sm" variant="ghost" onClick={() => setShowSecret(!showSecret)}>
            {t(showSecret ? keys.hideSecret : keys.showSecret)}
          </Button>
        </div>
      )}
      {wifi?.hidden && <p className="read-summary__note">{t(keys.summaryHiddenNetwork)}</p>}
    </>
  );
}
