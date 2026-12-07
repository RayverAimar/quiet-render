import { expect, test } from "vitest";
import { content } from "../messages/content";
import { buildContent, hasDanger } from "./build";
import { CONTENT } from "./registry";
import { type ContentType, type Draft, fileTitle } from "./spec";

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

test("a bare domain becomes an https link, with a note", () => {
  const content = build("url", { url: "ejemplo.com/carta" });
  expect(content.payload).toBe("https://ejemplo.com/carta");
  expect(content.warnings.map((warning) => warning.code)).toEqual(["url.scheme_added"]);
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

test("a contact without any name asks for a name or an organization", () => {
  const contact = build("vcard", { mobile: "987654321" });
  expect(contact.issues).toEqual([{ field: "firstName", code: "vcard.name_required" }]);
  expect(contact.missing.map((field) => field.key)).toEqual(["firstName"]);
});

test("a filled field reports its problem at once", () => {
  const content = build("wifi", { ssid: "Casa", password: "corta" });
  expect(content.issues.map((issue) => issue.code)).toEqual(["wifi.wpa_password_length"]);
});

test("phone numbers take Peru's country code unless another is chosen", () => {
  expect(build("phone", { number: "987 654 321" }).payload).toBe("tel:+51987654321");
  expect(build("whatsapp", { phone: "987654321", text: "Hola" }).payload).toBe(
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
  expect(build("email", { to: "a@ejemplo.com", cc: "nope" }).issues).toEqual([
    { field: "cc", code: "email.invalid_address" },
  ]);
});

test("a location builds from its numbers, or from a pasted map link alone", () => {
  expect(build("geo", { place: "https://maps.google.com/?q=-12.0464,-77.0428" }).payload).toBe(
    "geo:-12.0464,-77.0428",
  );
  expect(build("geo", { place: "Av. Larco 123" }).issues).toEqual([
    { field: "place", code: "required" },
  ]);
  expect(build("geo", { latitude: "-12,0464", longitude: "-77,0428" }).payload).toBe(
    "geo:-12.0464,-77.0428",
  );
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
  const full = build("vcard", { firstName: "Ana", lastName: "Quispe", mobile: "987654321" });
  expect(full.payload).toContain("TEL;TYPE=CELL:+51987654321");
  expect(full.payload).toContain("FN:Ana Quispe");
});

test("titles name the file without ever holding a secret", () => {
  const wifi = { ...CONTENT.wifi.empty, ssid: "Casa", password: "supersecreta" };
  expect(fileTitle(CONTENT.wifi, wifi)).toBe("wifi Casa");
  expect(CONTENT.wifi.name(wifi)).toBe("Casa");
});
