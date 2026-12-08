import { describe, expect, it } from "vitest";
import { type EventInput, event, type GeoInput, geo, isTimeZone, zoneOffsetMinutes } from "../src";

const crlf = (...lines: string[]) => `${lines.join("\r\n")}\r\n`;
const HEAD = [
  "BEGIN:VCALENDAR",
  "VERSION:2.0",
  "PRODID:-//Quiet Render//EN",
  "BEGIN:VEVENT",
  "UID:u1",
];
const TAIL = ["END:VEVENT", "END:VCALENDAR"];

describe("geo", () => {
  it.each([
    [{ latitude: -12.0464, longitude: -77.0428 }, "geo:-12.0464,-77.0428"],
    [
      { latitude: -12.0464, longitude: -77.0428, altitude: 154.5, uncertainty: 25 },
      "geo:-12.0464,-77.0428,154.5;u=25",
    ],
    [{ latitude: 1e-8, longitude: -1e-9 }, "geo:0,0"],
    [{ latitude: 0.000001234567, longitude: 10 }, "geo:0.0000012,10"],
  ] satisfies [GeoInput, string][])("%j → %s", (input, payload) => {
    expect(geo.build(input).payload).toBe(payload);
  });

  it("uses longitude 0 at the poles", () => {
    expect(geo.build({ latitude: 90, longitude: 45 })).toEqual({
      payload: "geo:90,0",
      warnings: [{ field: "longitude", code: "geo.pole_longitude_ignored", severity: "info" }],
    });
  });

  it("warns about 0,0", () => {
    expect(geo.build({ latitude: 0, longitude: 0 }).warnings[0]?.code).toBe("geo.null_island");
  });

  it.each([
    [
      { latitude: 91, longitude: 0 },
      [{ field: "latitude", code: "out_of_range", params: { min: -90, max: 90 } }],
    ],
    [
      { latitude: 0, longitude: -180.5 },
      [{ field: "longitude", code: "out_of_range", params: { min: -180, max: 180 } }],
    ],
    [{ latitude: Number.NaN, longitude: 1 }, [{ field: "latitude", code: "not_a_number" }]],
    [
      { latitude: 1, longitude: 1, uncertainty: -1 },
      [{ field: "uncertainty", code: "out_of_range", params: { min: 0, max: 40_075_000 } }],
    ],
  ] satisfies [GeoInput, unknown[]][])("validates %j", (input, issues) => {
    expect(geo.validate(input)).toEqual(issues);
  });

  it.each([
    ["geo:-12.0464,-77.0428", { latitude: -12.0464, longitude: -77.0428 }],
    [
      "GEO:13.4125,103.8667,12;u=30",
      { latitude: 13.4125, longitude: 103.8667, altitude: 12, uncertainty: 30 },
    ],
    ["geo:-12.05, -77.04;crs=wgs84", { latitude: -12.05, longitude: -77.04 }],
    ["geo:-12.05,-77.04?q=Lima", { latitude: -12.05, longitude: -77.04 }],
  ] satisfies [string, GeoInput][])("parses %s", (payload, input) => {
    expect(geo.parse(payload)).toEqual(input);
  });

  it.each(["geo:91,0", "geo:1,2;crs=mars2000", "geo:a,b", "geo:1"])("rejects %s", (payload) => {
    expect(geo.parse(payload)).toBeNull();
  });
});

describe("event build", () => {
  it("writes a floating timed event", () => {
    const input: EventInput = {
      uid: "u1",
      title: "Cena, fin de año; amigos",
      start: { date: "2026-12-31", time: "20:00" },
      end: { date: "2027-01-01", time: "01:30" },
      location: "Lima",
      description: "Traer\npostre",
    };
    const { payload, warnings } = event.build(input);
    expect(payload).toBe(
      crlf(
        ...HEAD,
        "SUMMARY:Cena\\, fin de año\\; amigos",
        "DTSTART:20261231T200000",
        "DTEND:20270101T013000",
        "LOCATION:Lima",
        "DESCRIPTION:Traer\\npostre",
        ...TAIL,
      ),
    );
    expect(warnings.map((w) => w.code)).toEqual(["event.floating_time"]);
  });

  it("converts local times to UTC when an offset is given", () => {
    const { payload, warnings } = event.build({
      uid: "u1",
      title: "Reunión",
      start: { date: "2026-12-31", time: "20:00" },
      utcOffsetMinutes: -300,
    });
    expect(payload).toBe(crlf(...HEAD, "SUMMARY:Reunión", "DTSTART:20270101T010000Z", ...TAIL));
    expect(warnings.map((w) => w.code)).toEqual(["event.no_end"]);
  });

  it("converts local times to UTC in a named zone, daylight saving included", () => {
    const build = (timeZone: string, date: string) =>
      event.build({ uid: "u1", title: "x", start: { date, time: "10:00" }, timeZone });
    expect(build("America/Lima", "2026-12-31").payload).toContain("DTSTART:20261231T150000Z");
    expect(build("America/New_York", "2026-01-15").payload).toContain("DTSTART:20260115T150000Z");
    expect(build("America/New_York", "2026-07-15").payload).toContain("DTSTART:20260715T140000Z");
    expect(build("Asia/Kolkata", "2026-07-15").payload).toContain("DTSTART:20260715T043000Z");
    expect(build("Asia/Kolkata", "2026-07-15").warnings.map((w) => w.code)).toEqual([
      "event.no_end",
    ]);
  });

  it("rejects a time zone that does not exist", () => {
    expect(
      event.validate({
        title: "x",
        start: { date: "2026-01-01", time: "10:00" },
        timeZone: "Mars/Base",
      }),
    ).toEqual([{ field: "timeZone", code: "event.invalid_time_zone" }]);
  });

  it("measures a zone's offset at a wall-clock time", () => {
    const wall = Date.UTC(2026, 6, 15, 10, 0);
    expect(zoneOffsetMinutes("America/New_York", wall)).toBe(-240);
    expect(zoneOffsetMinutes("America/Lima", wall)).toBe(-300);
    expect(isTimeZone("Europe/Madrid")).toBe(true);
    expect(isTimeZone("Nope/Nope")).toBe(false);
  });

  it("writes all-day events with an exclusive DTEND", () => {
    expect(
      event.build({
        uid: "u1",
        title: "Fiestas Patrias",
        start: { date: "2026-07-28" },
        end: { date: "2026-07-29" },
        allDay: true,
      }).payload,
    ).toBe(
      crlf(
        ...HEAD,
        "SUMMARY:Fiestas Patrias",
        "DTSTART;VALUE=DATE:20260728",
        "DTEND;VALUE=DATE:20260730",
        ...TAIL,
      ),
    );
    expect(
      event.build({ title: "Año nuevo", start: { date: "2026-12-31" }, allDay: true }).payload,
    ).toContain("DTEND;VALUE=DATE:20270101\r\n");
  });

  it("derives the same UID for the same event and another for a different one", () => {
    const uid = (title: string) =>
      /UID:(.+)\r\n/.exec(
        event.build({ title, start: { date: "2026-05-01" }, allDay: true }).payload,
      )?.[1];
    expect(uid("Feria")).toMatch(/^[0-9a-z]+@quiet-render$/);
    expect(uid("Feria")).toBe(uid("Feria"));
    expect(uid("Feria")).not.toBe(uid("Kermés"));
  });

  it.each([
    [{ date: "2026-05-01", time: "10:00" }, undefined, ["start.date"]],
    [{ date: "2026-05-01", time: "10:00" }, { date: "2026-05-02", time: "09:00" }, []],
    [{ date: "2026-04-01", time: "10:00" }, { date: "2026-04-30", time: "23:00" }, ["end.date"]],
  ])("warns when %j → %j ended before the day it is made", (start, end, fields) => {
    const { warnings } = event.build({
      title: "x",
      start,
      ...(end && { end }),
      stamp: new Date(Date.UTC(2026, 4, 2, 15, 0)),
    });
    expect(warnings.filter((w) => w.code === "event.past").map((w) => w.field)).toEqual(fields);
  });

  it("includes UID and DTSTAMP when given", () => {
    const { payload } = event.build({
      title: "x",
      start: { date: "2026-01-01", time: "10:00" },
      uid: "abc@ejemplo.pe",
      stamp: new Date(Date.UTC(2026, 0, 1, 12, 0, 0)),
    });
    expect(payload).toContain("UID:abc@ejemplo.pe\r\nDTSTAMP:20260101T120000Z\r\n");
  });

  it.each([
    [
      { title: "", start: { date: "2026-01-01", time: "10:00" } },
      [{ field: "title", code: "required" }],
    ],
    [
      { title: "x", start: { date: "2026-02-30", time: "10:00" } },
      [{ field: "start.date", code: "event.invalid_date" }],
    ],
    [
      { title: "x", start: { date: "01/02/2026", time: "10:00" } },
      [{ field: "start.date", code: "event.invalid_date" }],
    ],
    [
      { title: "x", start: { date: "2026-01-01", time: "24:00" } },
      [{ field: "start.time", code: "event.invalid_time" }],
    ],
    [{ title: "x", start: { date: "2026-01-01" } }, [{ field: "start.time", code: "required" }]],
    [
      {
        title: "x",
        start: { date: "2026-01-02", time: "10:00" },
        end: { date: "2026-01-01", time: "10:00" },
      },
      [{ field: "end.date", code: "event.end_before_start" }],
    ],
    [
      { title: "x", start: { date: "2026-01-02" }, end: { date: "2026-01-01" }, allDay: true },
      [{ field: "end.date", code: "event.end_before_start" }],
    ],
    [
      { title: "x", start: { date: "2026-01-01", time: "10:00" }, utcOffsetMinutes: 900 },
      [{ field: "utcOffsetMinutes", code: "out_of_range", params: { min: -720, max: 840 } }],
    ],
  ] satisfies [EventInput, unknown[]][])("validates %j", (input, issues) => {
    expect(event.validate(input)).toEqual(issues);
  });
});

describe("event parse", () => {
  it("reads a bare VEVENT with LF endings, UTC times and TZID", () => {
    const payload = [
      "BEGIN:VEVENT",
      "SUMMARY:Concierto",
      "DTSTART;TZID=America/Lima:20261115T193000",
      "DTEND:20261116T030000Z",
      "LOCATION:Parque\\, Lima",
      "END:VEVENT",
    ].join("\n");
    expect(event.parse(payload)).toEqual({
      title: "Concierto",
      start: { date: "2026-11-15", time: "19:30" },
      end: { date: "2026-11-16", time: "03:00" },
      location: "Parque, Lima",
    });
  });

  it("reads all-day events back with an inclusive end", () => {
    const built = event.build({
      title: "Feriado",
      start: { date: "2026-07-28" },
      end: { date: "2026-07-29" },
      allDay: true,
    });
    expect(event.parse(built.payload)).toEqual({
      title: "Feriado",
      start: { date: "2026-07-28" },
      end: { date: "2026-07-29" },
      allDay: true,
      uid: expect.stringMatching(/@quiet-render$/),
    });
  });

  it("keeps seconds and the UTC flag", () => {
    expect(event.parse("BEGIN:VEVENT\r\nDTSTART:20260101T101005Z\r\nEND:VEVENT")).toEqual({
      title: "",
      start: { date: "2026-01-01", time: "10:10:05" },
      utcOffsetMinutes: 0,
    });
  });

  it.each(["BEGIN:VCARD\r\nEND:VCARD", "BEGIN:VEVENT\r\nSUMMARY:x\r\nEND:VEVENT", "texto"])(
    "rejects %j",
    (payload) => {
      expect(event.parse(payload)).toBeNull();
    },
  );
});
