import { type EventInput, type EventMoment, event } from "@quiet-render/payloads";
import { content } from "../../messages/content";
import { compileWith, defineContent } from "../spec";

const FIELDS: Readonly<Record<string, string>> = {
  "start.date": "startDate",
  "start.time": "startTime",
  "end.date": "endDate",
  "end.time": "endTime",
  end: "endDate",
  utcOffsetMinutes: "fixedZone",
};

function moment(date: string, time: string): EventMoment {
  return time === "" ? { date } : { date, time };
}

/** This device's UTC offset at that local time, daylight saving included. */
function localOffsetMinutes(date: string, time: string): number | undefined {
  const offset = -new Date(`${date}T${time || "00:00"}`).getTimezoneOffset();
  return Number.isNaN(offset) ? undefined : offset;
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
    fixedZone: false,
  },
  name: (draft) => draft.title,
  fields: [
    { key: "title", kind: "text", label: content.keys.eventTitle },
    { key: "allDay", kind: "switch", label: content.keys.eventAllDay },
    { key: "startDate", kind: "date", label: content.keys.eventStartDate, half: true },
    {
      key: "startTime",
      kind: "time",
      label: content.keys.eventStartTime,
      half: true,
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
      optional: true,
      when: (draft) => !draft.allDay,
    },
    { key: "location", kind: "text", label: content.keys.eventLocation, optional: true },
    { key: "description", kind: "area", label: content.keys.eventDescription, optional: true },
    {
      key: "fixedZone",
      kind: "switch",
      label: content.keys.eventFixedZone,
      hint: content.keys.eventFixedZoneHint,
      when: (draft) => !draft.allDay,
    },
  ],
  compile(draft) {
    const hasEnd = draft.endDate !== "" || draft.endTime !== "";
    const offset =
      draft.fixedZone && !draft.allDay
        ? localOffsetMinutes(draft.startDate, draft.startTime)
        : undefined;
    const input: EventInput = {
      title: draft.title,
      allDay: draft.allDay,
      start: moment(draft.startDate, draft.startTime),
      ...(hasEnd && { end: moment(draft.endDate || draft.startDate, draft.endTime) }),
      location: draft.location,
      description: draft.description,
      ...(offset !== undefined && { utcOffsetMinutes: offset }),
    };
    return compileWith(event, input, (field) => FIELDS[field] ?? field);
  },
});
