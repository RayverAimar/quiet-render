import { expect, test } from "vitest";
import url from "./url";

test("the campaign fields add utm parameters to the link, and stay out when empty", () => {
  expect(url.compile({ ...url.empty, url: "example.com/menu" }).payload).toBe(
    "https://example.com/menu",
  );
  const tracked = url.compile({
    ...url.empty,
    url: "example.com/menu?mesa=2",
    utmSource: "flyer",
    utmMedium: "qr",
    utmCampaign: "verano",
  });
  expect(tracked.payload).toBe(
    "https://example.com/menu?mesa=2&utm_source=flyer&utm_medium=qr&utm_campaign=verano",
  );
});

test("an invalid link stays empty whatever the campaign says", () => {
  expect(url.compile({ ...url.empty, url: "", utmSource: "flyer" }).payload).toBe("");
});
