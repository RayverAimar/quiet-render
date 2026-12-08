import { type DetectedContent, detectContentType, type EventInput } from "@quiet-render/payloads";
import { CONTENT } from "../../../content/registry";
import { type ContentType, type Draft, deviceZone, FLOATING_ZONE } from "../../../content/spec";
import { type ContentState, INITIAL_CONTENT } from "../../../content/state";

const pad = (n: number) => String(n).padStart(2, "0");

/** A UTC wall-clock moment as this device's local date and time. */
function toLocal(date: string, time: string): { date: string; time: string } {
  const local = new Date(`${date}T${time}Z`);
  if (Number.isNaN(local.getTime())) return { date, time };
  return {
    date: `${local.getFullYear()}-${pad(local.getMonth() + 1)}-${pad(local.getDate())}`,
    time: `${pad(local.getHours())}:${pad(local.getMinutes())}`,
  };
}

function eventDraft(input: EventInput): Partial<Draft> {
  const allDay = input.allDay === true;
  const utc = input.utcOffsetMinutes !== undefined && !allDay;
  const moment = (date = "", time = "") => {
    const short = time.slice(0, 5);
    return utc && date && short ? toLocal(date, short) : { date, time: short };
  };
  const start = moment(input.start.date, input.start.time);
  const end = moment(input.end?.date, input.end?.time);
  return {
    title: input.title,
    allDay,
    startDate: start.date,
    startTime: allDay ? "" : start.time,
    endDate: end.date,
    endTime: allDay ? "" : end.time,
    location: input.location ?? "",
    description: input.description ?? "",
    timeZone: utc ? deviceZone() || FLOATING_ZONE : FLOATING_ZONE,
  };
}

function draftOf(detected: Exclude<DetectedContent, { type: "payment" }>): Partial<Draft> {
  switch (detected.type) {
    case "url":
      return { url: detected.input.url };
    case "text":
      return { text: detected.input.text };
    case "wifi": {
      const { ssid, security, password = "", hidden = false } = detected.input;
      return {
        ssid,
        security: security === "WEP" || security === "nopass" ? security : "WPA",
        password,
        hidden,
      };
    }
    case "whatsapp":
      return { phone: detected.input.phone, text: detected.input.text ?? "" };
    case "email": {
      const { to, cc = [], subject = "", body = "" } = detected.input;
      return { to, cc: cc.join(", "), subject, body };
    }
    case "sms":
      return { number: detected.input.number, message: detected.input.message ?? "" };
    case "phone":
      return { number: detected.input.number };
    case "geo":
      return {
        latitude: String(detected.input.latitude),
        longitude: String(detected.input.longitude),
      };
    case "event":
      return eventDraft(detected.input);
    case "vcard": {
      const input = detected.input;
      const phones = input.phones ?? [];
      const mobile = phones.find((p) => p.type === "cell") ?? phones.find((p) => p.type !== "work");
      const address = input.addresses?.[0];
      return {
        firstName: input.firstName ?? "",
        lastName: input.lastName ?? "",
        organization: input.organization ?? "",
        title: input.title ?? "",
        mobile: mobile?.number ?? "",
        workPhone: phones.find((p) => p.type === "work")?.number ?? "",
        email: input.emails?.[0]?.address ?? "",
        website: input.urls?.[0] ?? "",
        street: address?.street ?? "",
        locality: address?.locality ?? "",
        region: address?.region ?? "",
        postalCode: address?.postalCode ?? "",
        addressCountry: address?.country ?? "",
        note: input.note ?? "",
      };
    }
  }
}

/** The editor state that rebuilds a decoded payload; payment payloads open an empty editor. */
export function contentFromPayload(payload: string): ContentState {
  const detected = detectContentType(payload);
  if (detected.type === "payment") return INITIAL_CONTENT;
  const type: ContentType = detected.type;
  const draft = { ...CONTENT[type].empty, ...draftOf(detected) } as Draft;
  return { type, drafts: { ...INITIAL_CONTENT.drafts, [type]: draft } };
}
