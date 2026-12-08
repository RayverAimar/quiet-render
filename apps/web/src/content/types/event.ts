import {
  type EventInput,
  type EventMoment,
  event,
  isTimeZone,
  zoneOffsetMinutes,
} from "@quiet-render/payloads";
import { content } from "../messages";
import { compileWith, defineContent, deviceZone, FLOATING_ZONE } from "../spec";

const FIELDS: Readonly<Record<string, string>> = {
  "start.date": "startDate",
  "start.time": "startTime",
  "end.date": "endDate",
  "end.time": "endTime",
  end: "endDate",
  timeZone: "timeZone",
};

// The form already says both: the end is optional and the time zone field explains itself.
const SAID_BY_THE_FORM = new Set(["event.no_end", "event.floating_time"]);

function moment(date: string, time: string): EventMoment {
  return time === "" ? { date } : { date, time };
}

/** Today on this device, as the stamp the codec dates the code with and checks for past events. */
function today(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
}

/** "Lima (UTC−5)": a zone with its offset on that day, daylight saving included. */
function zoneName(zone: string, date: string, time: string): string {
  const wall = Date.parse(`${date}T${time || "00:00"}:00Z`);
  const city = zone.split("/").pop()?.replaceAll("_", " ") ?? zone;
  const offset = Number.isNaN(wall) || !isTimeZone(zone) ? 0 : zoneOffsetMinutes(zone, wall);
  const hours = Math.trunc(Math.abs(offset) / 60);
  const minutes = Math.abs(offset) % 60;
  const sign = offset < 0 ? "\u2212" : "+";
  const utc =
    offset === 0
      ? "UTC"
      : `UTC${sign}${hours}${minutes ? `:${String(minutes).padStart(2, "0")}` : ""}`;
  return `${city} (${utc})`;
}

export default defineContent({
  type: "event",
  label: content.keys.typeEvent,
  empty: {
    title: "",
    allDay: false,
    startDate: "",
    startTime: "",
    endDate: "",
    endTime: "",
    location: "",
    description: "",
    timeZone: deviceZone() || FLOATING_ZONE,
  },
  name: (draft) => draft.title,
  moreLabel: content.keys.eventMore,
  fields: [
    { key: "title", kind: "text", label: content.keys.eventTitle },
    { key: "allDay", kind: "switch", label: content.keys.eventAllDay },
    { key: "startDate", kind: "date", label: content.keys.eventStartDate, half: true },
    {
      key: "startTime",
      kind: "time",
      label: content.keys.eventStartTime,
      half: true,
      hintFor: (draft) =>
        draft.timeZone === FLOATING_ZONE
          ? { key: content.keys.eventTimeFloating }
          : {
              key: content.keys.eventTimeFixed,
              params: { zone: zoneName(String(draft.timeZone), draft.startDate, draft.startTime) },
            },
      when: (draft) => !draft.allDay,
    },
    {
      key: "endDate",
      kind: "date",
      label: content.keys.eventEndDate,
      half: true,
      optional: true,
    },
    {
      key: "endTime",
      kind: "time",
      label: content.keys.eventEndTime,
      half: true,
      requiredWhen: (draft) => draft.endDate !== "",
      when: (draft) => !draft.allDay,
    },
    {
      key: "location",
      kind: "text",
      label: content.keys.eventLocation,
      optional: true,
      more: true,
    },
    {
      key: "description",
      kind: "area",
      label: content.keys.eventDescription,
      optional: true,
      more: true,
    },
    {
      key: "timeZone",
      kind: "timezone",
      label: content.keys.eventTimeZone,
      when: (draft) => !draft.allDay,
    },
  ],
  compile(draft) {
    const hasEnd = draft.endDate !== "" || draft.endTime !== "";
    const zone = String(draft.timeZone);
    const input: EventInput = {
      title: draft.title,
      allDay: draft.allDay,
      start: moment(draft.startDate, draft.startTime),
      ...(hasEnd && { end: moment(draft.endDate || draft.startDate, draft.endTime) }),
      location: draft.location,
      description: draft.description,
      ...(!draft.allDay && zone !== FLOATING_ZONE && { timeZone: zone }),
      stamp: today(),
    };
    const compiled = compileWith(event, input, (field) => FIELDS[field] ?? field);
    const warnings = compiled.warnings.filter((warning) => !SAID_BY_THE_FORM.has(warning.code));
    return { ...compiled, warnings };
  },
});
