import { defaultDesign, PRESETS } from "@quiet-render/render";
import { expect, test } from "vitest";
import { sameValue } from "./sameValue";

test("the same settings in another key order are one design; any change makes another", () => {
  const reordered = Object.fromEntries(
    Object.entries(defaultDesign).reverse(),
  ) as typeof defaultDesign;
  expect(sameValue(defaultDesign, reordered)).toBe(true);
  expect(sameValue(defaultDesign, PRESETS.rounded)).toBe(false);
  expect(
    sameValue(defaultDesign, { ...defaultDesign, quietZone: defaultDesign.quietZone + 1 }),
  ).toBe(false);
});

test("a design saved with content is another entry than the same style alone", () => {
  const wifi = {
    type: "wifi",
    draft: { ssid: "Casa", security: "WPA", password: "", hidden: false },
  } as const;
  const reordered = {
    type: "wifi",
    draft: { hidden: false, password: "", security: "WPA", ssid: "Casa" },
  } as const;
  expect(sameValue(undefined, undefined)).toBe(true);
  expect(sameValue(wifi, undefined)).toBe(false);
  expect(sameValue(wifi, reordered)).toBe(true);
  expect(sameValue(wifi, { ...wifi, draft: { ...wifi.draft, ssid: "Oficina" } })).toBe(false);
});
