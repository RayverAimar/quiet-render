import { encodeText } from "@quiet-render/encoder";
import { type Design, layout, PRESETS, toSvg } from "@quiet-render/render";
import { expect, test } from "vitest";
import { svgIdPrefixer } from "./svgIds";

const shared = (a: Set<string>, b: Set<string>) => [...a].filter((id) => b.has(id));

function ids(text: string, design: Design): Set<string> {
  const svg = toSvg(layout(encodeText(text), design), { idPrefix: svgIdPrefixer(design)(text) });
  return new Set([...svg.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1] as string));
}

const blueGreen = PRESETS.gradient;
const redBrown: Design = {
  ...blueGreen,
  foreground: {
    type: "linear",
    angle: 45,
    stops: [
      { offset: 0, color: "#7a0b0b" },
      { offset: 1, color: "#5a2d00" },
    ],
  },
};

test("two designs, or two payloads, never share an id", () => {
  const a = ids("https://example.com", blueGreen);
  expect(a.size).toBeGreaterThan(0);
  expect(shared(a, ids("https://example.com", redBrown))).toEqual([]);
  expect(shared(a, ids("https://example.org", blueGreen))).toEqual([]);
});

test("the same code gets the same ids every time", () => {
  expect(ids("https://example.com", blueGreen)).toEqual(ids("https://example.com", blueGreen));
  expect(svgIdPrefixer(blueGreen)("x")).toMatch(/^qr-[0-9a-f]{8}$/);
});

test("a different logo image changes the ids", () => {
  const prefix = (uri: string) => svgIdPrefixer(blueGreen, { uri, aspect: 1 })("x");
  expect(prefix("data:image/png;base64,AAAA")).not.toBe(prefix("data:image/png;base64,BBBB"));
});
