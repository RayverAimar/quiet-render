import { expect, test } from "vitest";
import { buildContent, firstCaution, hasDanger, requirement, visibleFields } from "./build";
import { content } from "./messages";
import { CONTENT } from "./registry";
import { type ContentType, type Draft, deviceCountry, FLOATING_ZONE, fileTitle } from "./spec";

const EMV =
  "00020101021126360014com.example.pay0114+5199999999995204000053036045802PE5909Comercio16004Lima6304";

function build(type: ContentType, draft: Draft) {
  const spec = CONTENT[type];
  return buildContent(spec, { ...spec.empty, ...draft });
}

test("an untouched form is empty, not wrong", () => {
  for (const spec of Object.values(CONTENT)) {
    expect(buildContent(spec, spec.empty)).toMatchObject({
      payload: "",
      issues: [],
      incomplete: false,
    });
  }
});

test("a bare domain becomes an https link without a note, spaces and all", () => {
  expect(build("url", { url: "ejemplo.com/carta" })).toMatchObject({
    payload: "https://ejemplo.com/carta",
    warnings: [],
  });
  const spaced = build("url", { url: "ejemplo.com/mi carta" });
  expect(spaced.payload).toBe("https://ejemplo.com/mi%20carta");
  expect(spaced.warnings.map((warning) => warning.code)).toEqual(["url.reencoded"]);
});

test("an email address or a phone number typed as a link points to its own type", () => {
  const spec = CONTENT.url.fields[0];
  expect(spec?.suggest?.("ana@ejemplo.com")).toMatchObject({
    type: "email",
    draft: { to: "ana@ejemplo.com" },
  });
  expect(spec?.suggest?.("+51 987 654 321")).toMatchObject({ type: "phone" });
  expect(spec?.suggest?.("ejemplo.com/carta")).toBeUndefined();
});

test("a private network address or a shortener is a caution, not a danger", () => {
  for (const url of ["http://192.168.0.1/login", "https://bit.ly/abc"]) {
    const content = build("url", { url });
    expect(content.warnings.some((warning) => warning.severity === "warn")).toBe(true);
    expect(hasDanger(content)).toBe(false);
  }
});

test("a payment payload is refused in any field that could carry it", () => {
  for (const content of [
    build("text", { text: EMV }),
    build("url", { url: `https://example.com/?q=${EMV}` }),
  ]) {
    expect(content).toMatchObject({ payload: "", refused: true, incomplete: true });
  }
});

test("a lookalike link builds, flagged as dangerous", () => {
  const content = build("url", { url: "http://bcp-seguro.xyz/login" });
  expect(content.payload).not.toBe("");
  expect(hasDanger(content)).toBe(true);
});

test("once the form is started, every empty field that stops the code is named", () => {
  expect(build("wifi", { ssid: "Casa" })).toMatchObject({
    payload: "",
    issues: [{ field: "password", code: "required" }],
    incomplete: true,
  });
  expect(build("wifi", { ssid: "Casa" }).missing.map((field) => field.label)).toEqual([
    content.keys.wifiPassword,
  ]);
  const event = build("event", { title: "Feria" });
  expect(event.issues).toEqual([
    { field: "startDate", code: "required" },
    { field: "startTime", code: "required" },
  ]);
  expect(event.missing.map((field) => field.key)).toEqual(["startDate", "startTime"]);
});

test("a contact needs a name or a company, and says so in one rule", () => {
  const contact = build("vcard", { mobile: "987654321" });
  expect(contact.issues).toEqual([{ field: "firstName", code: "vcard.name_required" }]);
  expect(contact.missing).toEqual([{ key: "firstName", label: content.keys.vcardNameOrCompany }]);
  expect(build("vcard", { organization: "Panadería Sol" })).toMatchObject({
    incomplete: false,
    missing: [],
  });
  const fields = CONTENT.vcard.fields;
  const marks = fields.map((field) => requirement(field, CONTENT.vcard.empty));
  expect(marks.filter(Boolean)).toEqual([
    content.keys.vcardNameOrCompany,
    content.keys.vcardNameOrCompany,
  ]);
});

test("an event end time is required once there is an end date, and marked so", () => {
  const event = { title: "Feria", startDate: "2027-03-10", startTime: "18:00" };
  const endTime = CONTENT.event.fields.find((field) => field.key === "endTime");
  if (!endTime) throw new Error("no end time");
  expect(requirement(endTime, { ...CONTENT.event.empty, ...event })).toBeUndefined();
  const withEndDate = { ...event, endDate: "2027-03-11" };
  expect(requirement(endTime, { ...CONTENT.event.empty, ...withEndDate })).toBe("required");
  expect(build("event", withEndDate).missing).toEqual([
    { key: "endTime", label: content.keys.eventEndTime },
  ]);
  expect(build("event", { ...event, endTime: "20:00", timeZone: FLOATING_ZONE }).payload).toContain(
    "DTEND:20270310T200000",
  );
});

test("only fields that stop the code are marked, and choices never are", () => {
  const wifi = CONTENT.wifi.fields.map((field) => requirement(field, CONTENT.wifi.empty));
  expect(wifi).toEqual(["required", undefined, "required", undefined]);
  const email = CONTENT.email.fields.map((field) => requirement(field, CONTENT.email.empty));
  expect(email).toEqual(["required", undefined, undefined, undefined]);
});

test("a filled field reports its problem at once", () => {
  const content = build("wifi", { ssid: "Casa", password: "corta" });
  expect(content.issues.map((issue) => issue.code)).toEqual(["wifi.wpa_password_length"]);
});

test("phone numbers take the chosen country's code", () => {
  expect(build("phone", { country: "PE", number: "987 654 321" }).payload).toBe("tel:+51987654321");
  expect(build("whatsapp", { country: "PE", phone: "987654321", text: "Hola" }).payload).toBe(
    "https://wa.me/51987654321?text=Hola",
  );
  expect(build("sms", { number: "3001234567", country: "CO" }).payload).toBe("SMSTO:+573001234567");
});

test("wifi without a password drops the password field", () => {
  const content = build("wifi", { ssid: "Cafe", security: "nopass", password: "ignored" });
  expect(content.payload).toBe("WIFI:T:nopass;S:Cafe;;");
});

test("email collects several copies and maps their problems to the one field", () => {
  expect(build("email", { to: "a@ejemplo.com", cc: "b@ejemplo.com, c@ejemplo.com" }).payload).toBe(
    "mailto:a@ejemplo.com?cc=b@ejemplo.com,c@ejemplo.com",
  );
  expect(build("email", { to: "a@ejemplo.com", cc: "b@ejemplo.com, nope" }).issues).toEqual([
    { field: "cc", code: "email.invalid_address", params: { address: "nope" } },
  ]);
});

test("a location builds from its numbers, or from a pasted map link alone", () => {
  expect(build("geo", { place: "https://maps.google.com/?q=-12.0464,-77.0428" }).payload).toBe(
    "geo:-12.0464,-77.0428",
  );
  expect(build("geo", { place: "Av. Larco 123" }).issues).toEqual([
    { field: "place", code: "url.invalid" },
  ]);
  expect(build("geo", { place: "-12.04" }).issues).toEqual([{ field: "place", code: "required" }]);
  expect(build("geo", { place: "0,0" }).payload).toBe("geo:0,0");
  expect(build("geo", { place: "90,180" }).payload).toBe("geo:90,0");
  expect(build("geo", { latitude: "-12,0464", longitude: "-77,0428" }).payload).toBe(
    "geo:-12.0464,-77.0428",
  );
  expect(build("geo", { latitude: "0", longitude: "0" }).warnings.map((w) => w.code)).toEqual([
    "geo.null_island",
  ]);
  expect(build("geo", { place: "0, 0", latitude: "0", longitude: "0" }).warnings[0]).toMatchObject({
    field: "place",
    code: "geo.null_island",
  });
  expect(build("geo", { latitude: "91", longitude: "0" }).issues[0]).toMatchObject({
    field: "latitude",
    code: "out_of_range",
  });
});

test("an event maps its problems to the date and time fields", () => {
  const content = build("event", {
    title: "Feria",
    startDate: "2027-03-10",
    startTime: "18:00",
    endDate: "2027-03-09",
    endTime: "19:00",
  });
  expect(content.issues).toEqual([{ field: "endDate", code: "event.end_before_start" }]);
  const allDay = build("event", { title: "Feria", allDay: true, startDate: "2027-03-10" });
  expect(allDay.payload).toContain("DTSTART;VALUE=DATE:20270310");
});

test("a contact maps each phone's problem back to its own field", () => {
  const content = build("vcard", { firstName: "Ana", workPhone: "abc" });
  expect(content.issues).toEqual([{ field: "workPhone", code: "phone.invalid_characters" }]);
  const full = build("vcard", {
    firstName: "Ana",
    lastName: "Quispe",
    country: "PE",
    mobile: "987654321",
  });
  expect(full.payload).toContain("TEL;TYPE=CELL:+51987654321");
  expect(full.payload).toContain("FN:Ana Quispe");
});

test("titles name the file without ever holding a secret", () => {
  const wifi = { ...CONTENT.wifi.empty, ssid: "Casa", password: "supersecreta" };
  expect(fileTitle(CONTENT.wifi, wifi)).toBe("wifi Casa");
  expect(CONTENT.wifi.name(wifi)).toBe("Casa");
});

test("the phone country follows the locale's region, Peru when nothing names one", () => {
  expect(deviceCountry(["es-CO", "es"], "UTC")).toBe("CO");
  expect(deviceCountry(["en-US"], "UTC")).toBe("US");
  expect(deviceCountry(["es", "en-FR"], "UTC")).toBe("PE");
  expect(deviceCountry([], "")).toBe("PE");
});

test("the locale's region wins over the time zone", () => {
  expect(deviceCountry(["es-ES", "es"], "America/Lima")).toBe("ES");
  expect(deviceCountry(["es-MX"], "Europe/Madrid")).toBe("MX");
  expect(deviceCountry(["en-GB"], "America/New_York")).toBe("GB");
  expect(deviceCountry(["en-US", "es-PE"], "America/Lima")).toBe("US");
});

test("a locale without an offered region falls back to the time zone", () => {
  expect(deviceCountry(["es", "es-ES"], "America/Lima")).toBe("PE");
  expect(deviceCountry(["es"], "America/Mexico_City")).toBe("MX");
  expect(deviceCountry(["es"], "America/Argentina/Buenos_Aires")).toBe("AR");
  expect(deviceCountry(["en-FR"], "Europe/Madrid")).toBe("ES");
  expect(deviceCountry(["en"], "Asia/Tokyo")).toBe("PE");
});

test.each([
  ["es-MX", "America/Mexico_City", "MX"],
  ["en-US", "America/New_York", "US"],
  ["es-ES", "Europe/Madrid", "ES"],
  ["en-GB", "Europe/London", "GB"],
])("a %s device in %s gets %s", (language, zone, country) => {
  expect(deviceCountry([language], zone)).toBe(country);
});

test.each([
  ["es-MX", "UTC", "MX"],
  ["en-GB", "Etc/GMT", "GB"],
  ["es-MX", "", "MX"],
  ["en-GB", "Asia/Unknown", "GB"],
])(
  "a %s device in the unmapped zone %j gets %s from its language region",
  (language, zone, country) => {
    expect(deviceCountry([language, "en"], zone)).toBe(country);
  },
);

test("a malformed language tag is skipped", () => {
  expect(deviceCountry(["not a tag", "es-CO"], "UTC")).toBe("CO");
  expect(deviceCountry(["not a tag", "es"], "America/Bogota")).toBe("CO");
});

test("a link to the local network outranks its missing https in the verdict", () => {
  expect(firstCaution(build("url", { url: "http://192.168.0.1/login" }))).toBe("url.local_host");
  expect(firstCaution(build("url", { url: "https://bit.ly/abc" }))).toBe("url.shortener");
  expect(firstCaution(build("url", { url: "ejemplo.com/carta" }))).toBeUndefined();
});

test.each<[ContentType, Draft]>([
  ["url", { url: "javascript:alert(1)" }],
  ["url", { url: "no es un enlace" }],
  ["text", { text: "a\u202Eb" }],
  ["wifi", { ssid: "Casa", security: "WEP", password: "123" }],
  ["wifi", { ssid: "Casa", password: "corta" }],
  ["whatsapp", { phone: "12" }],
  ["vcard", { firstName: "Ana", mobile: "12", workPhone: "abc", email: "nope", website: "a b" }],
  ["email", { to: "nope", cc: "tampoco" }],
  ["sms", { number: "abc" }],
  ["phone", { number: "12" }],
  ["geo", { place: "Av. Larco 123" }],
  ["geo", { latitude: "91", longitude: "0" }],
  [
    "event",
    {
      title: "x",
      startDate: "2027-03-10",
      startTime: "10:00",
      endDate: "2027-03-09",
      endTime: "09:00",
    },
  ],
])("every problem in a %s form sits on a field the form shows", (type, draft) => {
  const spec = CONTENT[type];
  const full = { ...spec.empty, ...draft };
  const shown = new Set(visibleFields(spec, full).map((field) => field.key));
  const content = buildContent(spec, full);
  expect(content.issues.length).toBeGreaterThan(0);
  for (const issue of content.issues) expect(shown).toContain(issue.field);
});

test("an event carries a UID and DTSTAMP, and says when it is already over", () => {
  const future = build("event", { title: "Feria", startDate: "2099-03-10", startTime: "18:00" });
  expect(future.payload).toMatch(/\r\nUID:[0-9a-z]+@quiet-render\r\nDTSTAMP:\d{8}T000000Z\r\n/);
  expect(future.warnings.map((warning) => warning.code)).not.toContain("event.past");
  const past = build("event", { title: "Feria", startDate: "2001-03-10", startTime: "18:00" });
  expect(past.warnings).toContainEqual(
    expect.objectContaining({ field: "startDate", code: "event.past" }),
  );
});

test("the start time says which time zone it is in", () => {
  const spec = CONTENT.event;
  const startTime = spec.fields.find((field) => field.key === "startTime");
  const draft = { ...spec.empty, startDate: "2027-03-10", startTime: "18:00" };
  expect(startTime?.hintFor?.({ ...draft, timeZone: FLOATING_ZONE })?.params).toBeUndefined();
  expect(startTime?.hintFor?.({ ...draft, timeZone: "America/Lima" })?.params).toEqual({
    zone: expect.stringMatching(/\((?:UTC|UTC[+−]\d{1,2}(?::\d{2})?)\)$/),
  });
});

test("an event is written in the chosen zone, and floats when asked to", () => {
  const draft = { title: "Feria", startDate: "2099-07-15", startTime: "10:00" };
  const inZone = (timeZone: string) => build("event", { ...draft, timeZone });
  expect(inZone("America/New_York").payload).toContain("DTSTART:20990715T140000Z");
  expect(inZone("America/Lima").payload).toContain("DTSTART:20990715T150000Z");
  expect(inZone(FLOATING_ZONE).payload).toContain("DTSTART:20990715T100000\r\n");
  expect(inZone("America/New_York").warnings.map((warning) => warning.code)).not.toContain(
    "event.floating_time",
  );
});

test("the time hint names the chosen zone with its offset on that day", () => {
  const startTime = CONTENT.event.fields.find((field) => field.key === "startTime");
  const draft = { ...CONTENT.event.empty, startDate: "2099-07-15", startTime: "10:00" };
  const zoneParams = (timeZone: string) => startTime?.hintFor?.({ ...draft, timeZone })?.params;
  expect(zoneParams("America/New_York")).toEqual({ zone: "New York (UTC\u22124)" });
  expect(zoneParams("Asia/Kolkata")).toEqual({ zone: "Kolkata (UTC+5:30)" });
  expect(startTime?.hintFor?.({ ...draft, timeZone: FLOATING_ZONE })?.key).toBe(
    content.keys.eventTimeFloating,
  );
});

test("an event form starts on the device's own zone", () => {
  expect(Reflect.get(CONTENT.event.empty, "timeZone")).toBe(
    Intl.DateTimeFormat().resolvedOptions().timeZone,
  );
});

test("a WIFI payload in an SMS body is read as it would be in Text", () => {
  const body = "WIFI:T:nopass;S:Cafe;;";
  expect(firstCaution(build("text", { text: body }))).toBe("wifi.open_network");
  expect(firstCaution(build("sms", { country: "PE", number: "987654321", message: body }))).toBe(
    "wifi.open_network",
  );
});

test("a service code is dangerous in a Link too", () => {
  expect(hasDanger(build("url", { url: "tel:*21*5551234#" }))).toBe(true);
});

test("phone fields suggest a number in the chosen country's format", () => {
  const number = CONTENT.phone.fields.find((field) => field.key === "number");
  expect(number?.example?.({ ...CONTENT.phone.empty, country: "MX" })).toBe("55 1234 5678");
  expect(number?.example?.({ ...CONTENT.phone.empty, country: "ES" })).toBe("612 34 56 78");
});

test("Text runs the link and payload checks a Link would", () => {
  expect(hasDanger(build("text", { text: "https://paypa1.com/login" }))).toBe(true);
  expect(hasDanger(build("text", { text: "tel:*21*987654321#" }))).toBe(true);
  expect(firstCaution(build("text", { text: "WIFI:T:nopass;S:Cafe;;" }))).toBe("wifi.open_network");
  expect(build("text", { text: "upi://pay?pa=tienda@upi" }).refused).toBe(true);
  expect(
    build("whatsapp", {
      phone: "987654321",
      text: "bitcoin:bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh",
    }).refused,
  ).toBe(true);
});
