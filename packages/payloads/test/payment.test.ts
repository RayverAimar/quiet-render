import { describe, expect, it } from "vitest";
import { crc16CcittFalse, detectPaymentPayload, parseEmvTlv, text, url } from "../src";

const tlv = (id: string, value: string) => `${id}${String(value.length).padStart(2, "0")}${value}`;

function withCrc(body: string): string {
  const head = `${body}6304`;
  return head + crc16CcittFalse(head).toString(16).toUpperCase().padStart(4, "0");
}

// Synthetic merchant data in the EMV MPM layout used by Peruvian wallets.
const MERCHANT_BODY = [
  tlv("00", "01"),
  tlv("01", "11"),
  tlv("26", tlv("00", "com.example.wallet") + tlv("01", "TEST0001")),
  tlv("52", "5812"),
  tlv("53", "604"),
  tlv("58", "PE"),
  tlv("59", "COMERCIO DE PRUEBA"),
  tlv("60", "LIMA"),
].join("");
const STATIC_QR = withCrc(MERCHANT_BODY);
const DYNAMIC_QR = withCrc(
  [tlv("00", "01"), tlv("01", "12"), tlv("26", tlv("00", "pe.test")), tlv("54", "15.50")].join(""),
);

describe("crc16CcittFalse", () => {
  it("matches the catalogue check value", () => {
    expect(crc16CcittFalse("123456789")).toBe(0x29b1);
  });

  it("is 0xFFFF for empty input (init value, no xorout)", () => {
    expect(crc16CcittFalse("")).toBe(0xffff);
  });
});

describe("parseEmvTlv", () => {
  it("splits top-level fields", () => {
    const fields = parseEmvTlv(STATIC_QR);
    expect(fields?.map((f) => f.id)).toEqual([
      "00",
      "01",
      "26",
      "52",
      "53",
      "58",
      "59",
      "60",
      "63",
    ]);
    expect(fields?.find((f) => f.id === "59")?.value).toBe("COMERCIO DE PRUEBA");
  });

  it("rejects truncated or non-numeric headers", () => {
    expect(parseEmvTlv("000201010")).toBeNull();
    expect(parseEmvTlv("0002010A02")).toBeNull();
  });
});

describe("detectPaymentPayload", () => {
  it.each([
    ["static", STATIC_QR],
    ["dynamic", DYNAMIC_QR],
  ])("detects a %s merchant QR with a valid CRC", (_, payload) => {
    expect(detectPaymentPayload(payload)).toEqual({
      isPayment: true,
      confidence: "high",
      reason: "emv_mpm_valid_crc",
    });
  });

  it("accepts a lowercase CRC and surrounding whitespace", () => {
    const lower = STATIC_QR.slice(0, -4) + STATIC_QR.slice(-4).toLowerCase();
    expect(detectPaymentPayload(`  ${lower}\n`).reason).toBe("emv_mpm_valid_crc");
  });

  it("flags a bad CRC with medium confidence", () => {
    const last = STATIC_QR.at(-1) === "0" ? "1" : "0";
    expect(detectPaymentPayload(STATIC_QR.slice(0, -1) + last)).toEqual({
      isPayment: true,
      confidence: "medium",
      reason: "emv_mpm_invalid_crc",
    });
  });

  it("flags a mutated merchant name through the CRC", () => {
    const mutated = STATIC_QR.replace("COMERCIO DE PRUEBA", "COMERCIO DE PRUEBO");
    expect(detectPaymentPayload(mutated).reason).toBe("emv_mpm_invalid_crc");
  });

  it("flags a missing CRC tag", () => {
    expect(detectPaymentPayload(MERCHANT_BODY)).toMatchObject({
      isPayment: true,
      confidence: "medium",
      reason: "emv_mpm_missing_crc",
    });
  });

  it("flags a broken TLV that starts like EMV with low confidence", () => {
    expect(detectPaymentPayload(`${STATIC_QR.slice(0, 30)}x`)).toMatchObject({
      isPayment: true,
      confidence: "low",
      reason: "emv_mpm_malformed",
    });
  });

  it("flags EMV content embedded in a URL", () => {
    const payload = `https://pay.example/?qr=${STATIC_QR}`;
    expect(detectPaymentPayload(payload)).toMatchObject({ isPayment: true, confidence: "low" });
  });

  it("detects consumer-presented mode", () => {
    expect(detectPaymentPayload("hQVDUFYwMWEaTwegAAAAAwEEUAhWSVNBIENSRURJVFcSQ").reason).toBe(
      "emv_cpm",
    );
  });

  it.each([
    "000201",
    "https://example.com",
    "Mi número es 000201",
    "WIFI:T:WPA;S:casa;P:00020101;;",
  ])("does not flag %j", (payload) => {
    expect(detectPaymentPayload(payload)).toEqual({
      isPayment: false,
      confidence: "none",
      reason: "not_payment",
    });
  });

  it("makes builders refuse payment content", () => {
    expect(text.validate({ text: STATIC_QR })).toEqual([
      { field: "payload", code: "payment_payload_refused" },
    ]);
    expect(() => text.build({ text: STATIC_QR })).toThrow(/payment_payload_refused/);
    expect(url.validate({ url: `https://pay.example/?qr=${STATIC_QR}` })).toContainEqual({
      field: "payload",
      code: "payment_payload_refused",
    });
  });
});
