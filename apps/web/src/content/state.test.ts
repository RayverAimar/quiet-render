import { expect, test } from "vitest";
import { buildContent } from "./build";
import { CONTENT } from "./registry";
import { INITIAL_CONTENT, restoreContent, selectType, setField, storableContent } from "./state";

test("editing a field touches only the selected type's draft", () => {
  const next = setField({ ...INITIAL_CONTENT, type: "wifi" }, "ssid", "Casa");
  expect(next.drafts.wifi).toMatchObject({ ssid: "Casa" });
  expect(next.drafts.url).toBe(INITIAL_CONTENT.drafts.url);
});

test("stored content is restored key by key, dropping what does not belong", () => {
  const restored = restoreContent({
    type: "wifi",
    drafts: { wifi: { ssid: "Casa", hidden: "yes", extra: 1 }, bogus: { a: "b" } },
  });
  expect(restored.type).toBe("wifi");
  expect(restored.drafts.wifi).toEqual({ ...INITIAL_CONTENT.drafts.wifi, ssid: "Casa" });
  expect(Object.keys(restored.drafts)).toEqual(Object.keys(INITIAL_CONTENT.drafts));
});

test("garbage restores to the empty state", () => {
  for (const stored of [undefined, null, 3, [], { type: "payment" }]) {
    expect(restoreContent(stored)).toEqual(INITIAL_CONTENT);
  }
});

test("passwords are never written to storage", () => {
  const typed = setField(
    setField({ ...INITIAL_CONTENT, type: "wifi" }, "ssid", "Casa"),
    "password",
    "secreta123",
  );
  const stored = storableContent(typed);
  expect(stored.drafts.wifi).toMatchObject({ ssid: "Casa", password: "" });
  expect(JSON.stringify(stored)).not.toContain("secreta123");
});

test("a pasted map link fills the coordinates, which stay editable", () => {
  const pasted = setField(
    { ...INITIAL_CONTENT, type: "geo" },
    "place",
    "https://www.google.com/maps/place/Lima/@-12.0464,-77.0428,15z",
  );
  expect(pasted.drafts.geo).toMatchObject({ latitude: "-12.0464", longitude: "-77.0428" });
  const edited = setField(setField(pasted, "latitude", "-12.05"), "place", "Lima centro");
  expect(edited.drafts.geo).toMatchObject({ latitude: "-12.05", longitude: "-77.0428" });
});

test("coordinates a map link filled leave with it, so the code never points at the old place", () => {
  const geo = { ...INITIAL_CONTENT, type: "geo" as const };
  const pasted = setField(geo, "place", "-12.0464, -77.0428");
  const changed = setField(pasted, "place", "Av. Larco 123");
  expect(changed.drafts.geo).toMatchObject({ latitude: "", longitude: "" });
  expect(buildContent(CONTENT.geo, changed.drafts.geo).payload).toBe("");
  const moved = setField(pasted, "place", "-12.1, -77.03");
  expect(moved.drafts.geo).toMatchObject({ latitude: "-12.1", longitude: "-77.03" });
});

test("WhatsApp, SMS and Call carry the number, country and message between them", () => {
  let state = selectType(INITIAL_CONTENT, "whatsapp");
  state = setField(setField(state, "country", "CO"), "phone", "3001234567");
  state = setField(state, "text", "Hola");
  const sms = selectType(state, "sms");
  expect(sms.drafts.sms).toMatchObject({ country: "CO", number: "3001234567", message: "Hola" });
  const call = selectType(sms, "phone");
  expect(call.drafts.phone).toMatchObject({ country: "CO", number: "3001234567" });
  const typed = setField(call, "number", "999");
  expect(selectType(selectType(typed, "url"), "phone").drafts.phone).toMatchObject({
    number: "999",
  });
  expect(selectType(typed, "sms").drafts.sms).toMatchObject({ number: "3001234567" });
});
