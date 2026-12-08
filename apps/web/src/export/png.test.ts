import { deflateSync } from "node:zlib";
import { expect, test } from "vitest";
import { crc32, pngDensity, withPngDensity } from "./png";

function chunk(type: string, data: Uint8Array): Uint8Array {
  const body = new Uint8Array([...new TextEncoder().encode(type), ...data]);
  const out = new Uint8Array(8 + data.length + 4);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  out.set(body, 4);
  view.setUint32(8 + data.length, crc32(body));
  return out;
}

function onePixelPng(extra: Uint8Array[] = []): Uint8Array {
  const header = new Uint8Array(13);
  new DataView(header.buffer).setUint32(0, 1);
  new DataView(header.buffer).setUint32(4, 1);
  header.set([8, 0, 0, 0, 0], 8);
  const parts = [
    new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    ...extra,
    chunk("IDAT", deflateSync(new Uint8Array([0, 0]))),
    chunk("IEND", new Uint8Array()),
  ];
  return new Uint8Array(parts.flatMap((part) => [...part]));
}

test("crc32 matches the standard check value", () => {
  expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
});

test("300 DPI is written as 11811 pixels per metre, right after the header", () => {
  const png = withPngDensity(onePixelPng(), 300);
  const view = new DataView(png.buffer);
  expect(String.fromCharCode(...png.subarray(37, 41))).toBe("pHYs");
  expect(view.getUint32(41)).toBe(11811);
  expect(view.getUint32(45)).toBe(11811);
  expect(png[49]).toBe(1);
  expect(view.getUint32(50)).toBe(crc32(png.subarray(37, 50)));
  expect(pngDensity(png)).toBeCloseTo(300, 1);
});

test("the rest of the file is untouched", () => {
  const source = onePixelPng();
  const png = withPngDensity(source, 72);
  expect([...png.subarray(0, 33)]).toEqual([...source.subarray(0, 33)]);
  expect([...png.subarray(33 + 21)]).toEqual([...source.subarray(33)]);
});

test("an existing density is replaced, not duplicated", () => {
  const twice = withPngDensity(withPngDensity(onePixelPng(), 72), 600);
  const text = String.fromCharCode(...twice);
  expect(text.split("pHYs")).toHaveLength(2);
  expect(pngDensity(twice)).toBeCloseTo(600, 1);
});

test("anything else is refused", () => {
  expect(() => withPngDensity(new Uint8Array(64), 300)).toThrow(TypeError);
  expect(() => withPngDensity(onePixelPng(), 0)).toThrow(RangeError);
  expect(pngDensity(onePixelPng())).toBeUndefined();
});
