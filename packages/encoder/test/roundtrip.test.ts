import { describe, expect, test } from "vitest";
import {
  type ErrorCorrectionLevel,
  encodeBytes,
  encodeText,
  getVersionCapacity,
  type QrCode,
} from "../src/index";
import { decodeWithJsqr, decodeWithZxing } from "./decoders";

const utf8 = new TextEncoder();

const TEXTS = {
  spanish: "¿Dónde está el niño? Año 2026, señal fuerte: ¡sí!",
  emoji: "QR 🚀🎉 listo ✓ 👩‍💻",
  numeric: "31415926535897932384626433832795028841971693993751",
  alphanumeric: "HTTPS://EXAMPLE.COM/A-B/C:D $5 50% *+",
  mixed: "https://quiet-render.example/ticket/0012345678901234?ref=ABCDEF&lang=es",
  japanese: "日本語のテキスト",
} as const;

async function expectRoundTrip(qr: QrCode, text: string): Promise<void> {
  const zxing = await decodeWithZxing(qr);
  expect(zxing?.text).toBe(text);
  expect(zxing?.version).toBe(String(qr.version));
  expect(decodeWithJsqr(qr)?.bytes).toEqual(utf8.encode(text));
}

describe("round trip through zxing-wasm and jsQR", () => {
  for (const [name, text] of Object.entries(TEXTS)) {
    test(`${name} text`, async () => {
      await expectRoundTrip(encodeText(text), text);
    });
  }

  test("UTF-8 with an ECI designator", async () => {
    const text = TEXTS.spanish;
    const qr = encodeText(text, { eci: true });
    expect(qr.segments[0]).toEqual({ mode: "eci", count: 26 });
    expect((await decodeWithZxing(qr))?.text).toBe(text);
    expect(decodeWithJsqr(qr)?.text).toBe(text);
  });

  test("every level and every forced mask", async () => {
    const text = TEXTS.mixed;
    for (const ecl of ["L", "M", "Q", "H"] as const) {
      for (const mask of [0, 1, 2, 3, 4, 5, 6, 7] as const) {
        const qr = encodeText(text, { ecl, mask, boostEcl: false });
        expect(qr.mask).toBe(mask);
        const decoded = await decodeWithZxing(qr);
        expect(decoded?.text).toBe(text);
        expect(decoded?.ecLevel).toBe(ecl);
      }
    }
  });

  const nearCapacity: [number, ErrorCorrectionLevel][] = [
    [1, "M"],
    [5, "Q"],
    [7, "H"],
    [10, "L"],
    [20, "M"],
    [27, "Q"],
    [33, "H"],
    [40, "L"],
  ];
  for (const [version, ecl] of nearCapacity) {
    test(`near-capacity payloads at ${version}-${ecl}`, async () => {
      const options = { ecl, minVersion: version, maxVersion: version, boostEcl: false };
      const digits = getVersionCapacity(version, ecl, "numeric");
      const numeric = Array.from({ length: digits }, (_, i) => String((i * 7) % 10)).join("");
      await expectRoundTrip(encodeText(numeric, options), numeric);

      const alnumChars = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:";
      const n = getVersionCapacity(version, ecl, "alphanumeric");
      const alnum = Array.from({ length: n }, (_, i) => alnumChars[(i * 11) % 45]).join("");
      await expectRoundTrip(encodeText(alnum, options), alnum);

      const bytes = Uint8Array.from(
        { length: getVersionCapacity(version, ecl, "byte") },
        (_, i) => (i * 157 + 3) & 0xff,
      );
      const qr = encodeBytes(bytes, options);
      expect(qr.version).toBe(version);
      expect((await decodeWithZxing(qr))?.bytes).toEqual(bytes);
      expect(decodeWithJsqr(qr)?.bytes).toEqual(bytes);
    });
  }

  test("Spanish text filling a version 40 symbol", async () => {
    const text = TEXTS.spanish.repeat(40);
    const qr = encodeText(text, { ecl: "L" });
    expect(qr.version).toBeGreaterThanOrEqual(35);
    await expectRoundTrip(qr, text);
  });
});
