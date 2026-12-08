import type { HiddenKind, WarningCode } from "@quiet-render/payloads";
import type { MessageKey } from "../../i18n/define";
import type { ContentKind, Level } from "./analyze";
import messages from "./messages";

const { keys } = messages;

export const KIND_LABELS: Readonly<Record<ContentKind, MessageKey>> = {
  url: keys.kindUrl,
  text: keys.kindText,
  wifi: keys.kindWifi,
  whatsapp: keys.kindWhatsapp,
  vcard: keys.kindVcard,
  email: keys.kindEmail,
  sms: keys.kindSms,
  phone: keys.kindPhone,
  geo: keys.kindGeo,
  event: keys.kindEvent,
  payment: keys.kindPayment,
};

export const HIDDEN_LABELS: Readonly<Record<HiddenKind, MessageKey>> = {
  control: keys.hiddenControl,
  bidi_control: keys.hiddenBidiControl,
  bidi_mark: keys.hiddenBidiMark,
  invisible: keys.hiddenInvisible,
};

export const LEVELS: Readonly<
  Record<Level, { readonly label: MessageKey; readonly tone: "positive" | "caution" | "negative" }>
> = {
  clear: { label: keys.levelClear, tone: "positive" },
  caution: { label: keys.levelCaution, tone: "caution" },
  danger: { label: keys.levelDanger, tone: "negative" },
};

/** URL findings whose shared copy advises the person making a code, reworded for the one reading it. */
export const LINK_LABELS: Partial<Record<WarningCode, MessageKey>> = {
  "url.insecure_http": keys.linkInsecure,
  "url.idn_host": keys.linkIdn,
  "url.long": keys.linkLong,
  "url.shortener": keys.linkShortener,
  "url.local_host": keys.linkLocal,
  "url.dangerous_scheme": keys.linkActive,
  "url.non_web_scheme": keys.linkApp,
};
