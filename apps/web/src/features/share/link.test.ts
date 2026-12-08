import { defaultDesign, PRESETS } from "@quiet-render/render";
import { zlibSync } from "fflate";
import { afterEach, describe, expect, test, vi } from "vitest";
import { toBase64Url } from "./compression";
import { decodeShared, encodeShared, isLongLink, MAX_FRAGMENT_CHARS, shareUrl } from "./link";
import { MAX_LINK_LOGO_BYTES } from "./shared";

function fragmentOf(json: unknown): string {
  return toBase64Url(zlibSync(new TextEncoder().encode(JSON.stringify(json))));
}

function pngUri(bytes: number): string {
  return `data:image/png;base64,${Buffer.alloc(bytes, 7).toString("base64")}`;
}

const wifi = {
  type: "wifi",
  draft: { ssid: "Casa", security: "WPA", password: "secreto123", hidden: false },
} as const;

const EMV =
  "00020101021126360014com.example.pay0114+5199999999995204000053036045802PE5909Comercio16004Lima6304";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe.each([
  ["CompressionStream", false],
  ["the fflate fallback", true],
])("with %s", (_name, fallback) => {
  test("a design survives the round trip, and the link stays short", async () => {
    if (fallback) vi.stubGlobal("CompressionStream", undefined);
    const encoded = await encodeShared({ design: PRESETS.dots });
    expect(encoded).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(encoded.length).toBeLessThan(400);
    expect(await decodeShared(encoded)).toEqual({ ok: true, shared: { design: PRESETS.dots } });
  });

  test("a decompression bomb is refused before it fills memory", async () => {
    if (fallback) vi.stubGlobal("DecompressionStream", undefined);
    const bomb = toBase64Url(zlibSync(new Uint8Array(4 * 1024 * 1024), { level: 9 }));
    expect(bomb.length).toBeLessThan(MAX_FRAGMENT_CHARS);
    expect(await decodeShared(bomb)).toEqual({ ok: false, reason: "too_large" });
  });

  test("truncated deflate data is malformed", async () => {
    if (fallback) vi.stubGlobal("DecompressionStream", undefined);
    const encoded = await encodeShared({ design: PRESETS.gradient });
    expect(await decodeShared(encoded.slice(0, 20))).toEqual({ ok: false, reason: "malformed" });
  });
});

test("links written by one implementation open with the other", async () => {
  const native = await encodeShared({ design: PRESETS.rounded });
  vi.stubGlobal("CompressionStream", undefined);
  vi.stubGlobal("DecompressionStream", undefined);
  expect(await decodeShared(native)).toEqual({ ok: true, shared: { design: PRESETS.rounded } });
});

test("content is kept, but a WiFi password never travels in a link", async () => {
  const encoded = await encodeShared({ design: defaultDesign, content: wifi });
  const result = await decodeShared(encoded);
  expect(result).toEqual({
    ok: true,
    shared: { design: defaultDesign, content: { ...wifi, draft: { ...wifi.draft, password: "" } } },
  });
});

test.each([
  ["a payment payload", { type: "text", draft: { text: EMV } }],
  ["a form that does not compile", { type: "url", draft: { url: "https://" } }],
] as const)("%s never goes into a link", async (_name, content) => {
  const encoded = await encodeShared({ design: defaultDesign, content });
  expect(await decodeShared(encoded)).toEqual({ ok: true, shared: { design: defaultDesign } });
});

test("a WiFi network whose password was never stored still travels", async () => {
  const content = { ...wifi, draft: { ...wifi.draft, password: "" } };
  const result = await decodeShared(await encodeShared({ design: defaultDesign, content }));
  expect(result).toEqual({ ok: true, shared: { design: defaultDesign, content } });
});

test("a hand-made link with a password has it cleared when read", async () => {
  const result = await decodeShared(fragmentOf({ v: 1, design: defaultDesign, content: wifi }));
  expect(result).toMatchObject({ ok: true, shared: { content: { draft: { password: "" } } } });
});

test("a small PNG logo travels, and a larger one or any other image is dropped", async () => {
  const small = { uri: pngUri(MAX_LINK_LOGO_BYTES), aspect: 1 };
  const read = await decodeShared(await encodeShared({ design: defaultDesign, logo: small }));
  expect(read.ok && read.shared.logo).toEqual(small);

  for (const logo of [
    { uri: pngUri(MAX_LINK_LOGO_BYTES + 1), aspect: 1 },
    { uri: "data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=", aspect: 1 },
    { uri: pngUri(100), aspect: Number.POSITIVE_INFINITY },
  ]) {
    const result = await decodeShared(fragmentOf({ v: 1, design: defaultDesign, logo }));
    expect(result).toEqual({ ok: true, shared: { design: defaultDesign } });
  }
});

test("unknown content types are dropped and unknown keys never reach the design", async () => {
  const result = await decodeShared(
    fragmentOf({
      v: 1,
      design: { ...defaultDesign, script: "<script>" },
      content: { type: "payment", draft: { amount: "10" } },
      extra: true,
    }),
  );
  expect(result).toEqual({ ok: true, shared: { design: defaultDesign } });
});

test.each([
  ["not base64url", "abc+/=", "malformed"],
  ["an impossible length", "abcde", "malformed"],
  ["empty", "", "malformed"],
  ["not deflate", toBase64Url(new TextEncoder().encode("plain text")), "malformed"],
  ["not JSON", toBase64Url(zlibSync(new TextEncoder().encode("{oops"))), "malformed"],
  ["not UTF-8", toBase64Url(zlibSync(new Uint8Array([0xff, 0xfe, 0x7b]))), "malformed"],
  ["over the length limit", "A".repeat(MAX_FRAGMENT_CHARS + 1), "too_large"],
  ["another app's JSON", fragmentOf({ foo: "bar" }), "invalid"],
  ["a future link version", fragmentOf({ v: 2, design: defaultDesign }), "invalid"],
  ["a design from a newer app", fragmentOf({ v: 1, design: { v: 99 } }), "invalid"],
  [
    "markup in a colour",
    fragmentOf({
      v: 1,
      design: { ...defaultDesign, foreground: { type: "solid", color: '#000"/><script>' } },
    }),
    "invalid",
  ],
  ["an array", fragmentOf([1, 2, 3]), "invalid"],
])("a fragment that is %s is refused", async (_name, fragment, reason) => {
  expect(await decodeShared(fragment)).toEqual({ ok: false, reason });
});

test("the share URL replaces any fragment of the page it is made on", () => {
  expect(shareUrl("abc", "https://qr.example/app/#/saved")).toBe("https://qr.example/app/#d=abc");
});

test("a link of about 5,000 characters is called long, a plain style link is not", async () => {
  expect(
    isLongLink(shareUrl(await encodeShared({ design: PRESETS.dots }), "https://example.test/")),
  ).toBe(false);
  expect(isLongLink("x".repeat(5000))).toBe(true);
});
