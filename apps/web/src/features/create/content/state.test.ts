import { expect, test } from "vitest";
import { INITIAL_CONTENT, restoreContent, setField, storableContent } from "./state";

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
