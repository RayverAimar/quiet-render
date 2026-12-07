import { defineCodec } from "../core/codec";
import { issue, warning } from "../core/codes";
import {
  type ContentLine,
  escapeText,
  joinContentLines,
  parseContentLines,
  unescapeText,
} from "../core/content-lines";
import { checkText, type Findings, merge } from "../core/text";

export interface EventMoment {
  /** YYYY-MM-DD */
  date: string;
  /** HH:MM or HH:MM:SS; ignored for all-day events. */
  time?: string;
}

export interface EventInput {
  title: string;
  start: EventMoment;
  /** For all-day events, the last day of the event (inclusive). */
  end?: EventMoment;
  allDay?: boolean;
  location?: string;
  description?: string;
  /** When set, times are local at this offset and written as UTC; otherwise they float. */
  utcOffsetMinutes?: number;
  uid?: string;
  stamp?: Date;
}

const DAY_MS = 86_400_000;

function parseDate(value: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const ms = Date.UTC(y, m - 1, d);
  const date = new Date(ms);
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d
    ? ms
    : null;
}

function parseTime(value: string): number | null {
  const match = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(value);
  if (!match) return null;
  const [h, m, s] = [Number(match[1]), Number(match[2]), Number(match[3] ?? 0)];
  return h < 24 && m < 60 && s < 60 ? ((h * 60 + m) * 60 + s) * 1000 : null;
}

const pad = (n: number, width = 2) => String(n).padStart(width, "0");

function formatDate(ms: number): string {
  const d = new Date(ms);
  return `${pad(d.getUTCFullYear(), 4)}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}`;
}

function formatDateTime(ms: number): string {
  const d = new Date(ms);
  return `${formatDate(ms)}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}`;
}

// Wall-clock moments are kept as milliseconds in a UTC frame so they compare and format
// without touching the host time zone.
function moment(field: string, value: EventMoment, allDay: boolean, findings: Findings) {
  const date = parseDate(value.date);
  if (date === null) findings.issues.push(issue(`${field}.date`, "event.invalid_date"));
  if (allDay) return date;
  if (!value.time) {
    findings.issues.push(issue(`${field}.time`, "required"));
    return null;
  }
  const time = parseTime(value.time);
  if (time === null) findings.issues.push(issue(`${field}.time`, "event.invalid_time"));
  return date === null || time === null ? null : date + time;
}

function compile(input: EventInput) {
  const allDay = input.allDay === true;
  const findings = checkText("title", input.title, false);
  if (input.title.trim() === "") findings.issues.push(issue("title", "required"));
  merge(findings, checkText("location", input.location ?? "", false));
  merge(findings, checkText("description", input.description ?? "", true));

  const offset = input.utcOffsetMinutes;
  if (offset !== undefined && !(Number.isInteger(offset) && offset >= -720 && offset <= 840)) {
    findings.issues.push(issue("utcOffsetMinutes", "out_of_range", { min: -720, max: 840 }));
  }
  const start = moment("start", input.start, allDay, findings);
  const end = input.end ? moment("end", input.end, allDay, findings) : null;
  if (start !== null && end !== null && end < start) {
    findings.issues.push(issue("end.date", "event.end_before_start"));
  }
  if (!allDay && !input.end) findings.warnings.push(warning("end", "event.no_end"));
  if (!allDay && offset === undefined) {
    findings.warnings.push(warning("utcOffsetMinutes", "event.floating_time"));
  }

  const stamp = (ms: number) =>
    offset === undefined ? formatDateTime(ms) : `${formatDateTime(ms - offset * 60_000)}Z`;
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Quiet Render//EN", "BEGIN:VEVENT"];
  if (input.uid?.trim()) lines.push(`UID:${escapeText(input.uid.trim())}`);
  if (input.stamp) lines.push(`DTSTAMP:${formatDateTime(input.stamp.getTime())}Z`);
  lines.push(`SUMMARY:${escapeText(input.title.trim())}`);
  if (allDay && start !== null) {
    // DTEND of a DATE event is exclusive: the day after the last day.
    lines.push(`DTSTART;VALUE=DATE:${formatDate(start)}`);
    lines.push(`DTEND;VALUE=DATE:${formatDate((end ?? start) + DAY_MS)}`);
  } else if (start !== null) {
    lines.push(`DTSTART:${stamp(start)}`);
    if (end !== null) lines.push(`DTEND:${stamp(end)}`);
  }
  if (input.location?.trim()) lines.push(`LOCATION:${escapeText(input.location.trim())}`);
  if (input.description?.trim()) {
    lines.push(`DESCRIPTION:${escapeText(input.description.trim())}`);
  }
  lines.push("END:VEVENT", "END:VCALENDAR");
  return { payload: joinContentLines(lines), ...findings };
}

interface ParsedMoment {
  ms: number;
  allDay: boolean;
  utc: boolean;
}

// TZID-qualified times are read as floating: resolving them needs the time zone database.
function parseMoment(line: ContentLine): ParsedMoment | null {
  const match = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/i.exec(line.value.trim());
  if (!match) return null;
  const n = (i: number) => Number(match[i] ?? 0);
  return {
    ms: Date.UTC(n(1), n(2) - 1, n(3), n(4), n(5), n(6)),
    allDay: match[4] === undefined || line.params.get("VALUE")?.[0] === "DATE",
    utc: match[7] !== undefined,
  };
}

function toMoment(ms: number, allDay: boolean): EventMoment {
  const d = new Date(ms);
  const date = `${pad(d.getUTCFullYear(), 4)}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  if (allDay) return { date };
  const seconds = d.getUTCSeconds();
  const time = `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
  return { date, time: seconds === 0 ? time : `${time}:${pad(seconds)}` };
}

function parse(payload: string): EventInput | null {
  const lines = parseContentLines(payload.trim());
  const begin = lines.findIndex((l) => l.name === "BEGIN" && l.value.toUpperCase() === "VEVENT");
  if (begin < 0) return null;
  const props = new Map<string, ContentLine>();
  for (const line of lines.slice(begin + 1)) {
    if (line.name === "END" && line.value.toUpperCase() === "VEVENT") break;
    if (!props.has(line.name)) props.set(line.name, line);
  }
  const startLine = props.get("DTSTART");
  const start = startLine && parseMoment(startLine);
  if (!start) return null;
  const endLine = props.get("DTEND");
  const end = endLine ? parseMoment(endLine) : null;
  const text = (name: string) => unescapeText(props.get(name)?.value ?? "");

  const result: EventInput = { title: text("SUMMARY"), start: toMoment(start.ms, start.allDay) };
  if (start.allDay) {
    result.allDay = true;
    if (end && end.ms - DAY_MS > start.ms) result.end = toMoment(end.ms - DAY_MS, true);
  } else if (end) {
    result.end = toMoment(end.ms, false);
  }
  if (start.utc) result.utcOffsetMinutes = 0;
  if (text("LOCATION")) result.location = text("LOCATION");
  if (text("DESCRIPTION")) result.description = text("DESCRIPTION");
  if (text("UID")) result.uid = text("UID");
  const stampLine = props.get("DTSTAMP");
  const stamp = stampLine ? parseMoment(stampLine) : null;
  if (stamp) result.stamp = new Date(stamp.ms);
  return result;
}

export const event = defineCodec("event", compile, parse);
