import { describe, expect, it } from "vitest";
import { COUNTRY_PLANS, normalizePhoneNumber, phone, sms, smsSegments, whatsapp } from "../src";

describe("normalizePhoneNumber", () => {
  it.each([
    ["+51 987 654 321", undefined, "+51987654321"],
    ["+51 (1) 234-5678", undefined, "+5112345678"],
    ["0051 987654321", undefined, "+51987654321"],
    ["987 654 321", "PE", "+51987654321"],
    ["987654321", "pe", "+51987654321"],
    ["51987654321", "PE", "+51987654321"],
    ["01 234 5678", "PE", "+5112345678"],
    ["55 1234 5678", "MX", "+525512345678"],
    ["(212) 555-0100", "US", "+12125550100"],
    ["+34 600 000 000", "PE", "+34600000000"],
    ["(01) 234-5678", "PE", "+5112345678"],
    ["987\u2013654\u2013321", "PE", "+51987654321"],
    ["+51 (0) 987 654 321", undefined, "+51987654321"],
    ["51 0987654321", "PE", "+51987654321"],
    ["051 987654321", "PE", "+51987654321"],
  ])("%s (%s) → %s", (raw, country, e164) => {
    const result = normalizePhoneNumber(raw, country);
    expect(result).toMatchObject({ ok: true, e164 });
  });

  it("reports the default country it applied", () => {
    expect(normalizePhoneNumber("987654321", "PE")).toEqual({
      ok: true,
      e164: "+51987654321",
      warnings: [
        {
          field: "number",
          code: "phone.default_country_applied",
          severity: "info",
          params: { country: "PE" },
        },
      ],
    });
  });

  it.each([
    ["", undefined, "required"],
    ["987654321", undefined, "phone.country_code_required"],
    ["987654321", "ZZ", "phone.unknown_country"],
    ["+51 98765 abc", undefined, "phone.invalid_characters"],
    ["+51 9*8#", undefined, "phone.invalid_characters"],
    ["+123", undefined, "phone.invalid_length"],
    ["+1234567890123456", undefined, "phone.invalid_length"],
  ])("%j (%s) → %s", (raw, country, code) => {
    expect(normalizePhoneNumber(raw, country)).toMatchObject({ ok: false, issue: { code } });
  });

  it("warns about a length unusual for the detected country", () => {
    const result = normalizePhoneNumber("+51 98765432100");
    expect(result.ok && result.warnings.map((w) => w.code)).toEqual(["phone.unusual_length"]);
  });
});

describe("phone", () => {
  it("builds an international tel: URI", () => {
    expect(phone.build({ number: "987 654 321", defaultCountry: "PE" }).payload).toBe(
      "tel:+51987654321",
    );
  });

  it("keeps a local number with a warning when no country is known", () => {
    expect(phone.build({ number: "987-654-321" })).toEqual({
      payload: "tel:987654321",
      warnings: [{ field: "number", code: "phone.no_country_code", severity: "warn" }],
    });
  });

  it("parses tel: URIs", () => {
    expect(phone.parse("TEL:+51-987-654-321")).toEqual({ number: "+51987654321" });
    expect(phone.parse("tel:+51987654321;ext=12")).toEqual({ number: "+51987654321" });
    expect(phone.parse("tel:*123%23")).toBeNull();
    expect(phone.parse("tel:%E0")).toBeNull();
  });
});

describe("whatsapp", () => {
  it.each([
    [{ phone: "+51 987 654 321" }, "https://wa.me/51987654321"],
    [
      { phone: "987654321", defaultCountry: "PE", text: "Hola, ¿tienen mesa? 🍽️" },
      "https://wa.me/51987654321?text=Hola%2C%20%C2%BFtienen%20mesa%3F%20%F0%9F%8D%BD%EF%B8%8F",
    ],
    [
      { phone: "+51987654321", text: "a&b=c\n#2" },
      "https://wa.me/51987654321?text=a%26b%3Dc%0A%232",
    ],
  ])("%j → %s", (input, payload) => {
    expect(whatsapp.build(input).payload).toBe(payload);
  });

  it("requires a country code", () => {
    expect(whatsapp.validate({ phone: "987654321" })).toEqual([
      { field: "phone", code: "phone.country_code_required" },
    ]);
  });

  it.each([
    ["https://wa.me/51987654321", { phone: "+51987654321" }],
    [
      "https://wa.me/51987654321?text=Hola+mundo%21",
      { phone: "+51987654321", text: "Hola mundo!" },
    ],
    [
      "https://api.whatsapp.com/send?phone=51987654321&text=Hola",
      { phone: "+51987654321", text: "Hola" },
    ],
    ["whatsapp://send?phone=+51987654321", { phone: "+51987654321" }],
  ])("parses %s", (payload, input) => {
    expect(whatsapp.parse(payload)).toEqual(input);
  });

  it.each([
    "https://wa.me/",
    "https://wa.me/51987654321?text=%E0",
    "https://example.com/51987654321",
  ])("rejects %s", (payload) => {
    expect(whatsapp.parse(payload)).toBeNull();
  });
});

describe("sms", () => {
  it.each([
    [{ number: "+51987654321" }, "SMSTO:+51987654321"],
    [
      { number: "+51987654321", message: "Hola: ¿llegas a las 8?" },
      "SMSTO:+51987654321:Hola: ¿llegas a las 8?",
    ],
    [
      { number: "987654321", defaultCountry: "PE", message: "Línea 1\nLínea 2" },
      "SMSTO:+51987654321:Línea 1\nLínea 2",
    ],
  ])("%j → %j", (input, payload) => {
    expect(sms.build(input).payload).toBe(payload);
  });

  it("reports multipart messages", () => {
    expect(smsSegments("a".repeat(160))).toBe(1);
    expect(smsSegments("a".repeat(161))).toBe(2);
    expect(smsSegments("{".repeat(80))).toBe(1);
    expect(smsSegments("{".repeat(81))).toBe(2);
    expect(smsSegments("á".repeat(70))).toBe(1);
    expect(smsSegments("á".repeat(71))).toBe(2);
    expect(smsSegments("ñandú")).toBe(1);
    const { warnings } = sms.build({ number: "+51987654321", message: "á".repeat(140) });
    expect(warnings).toContainEqual({
      field: "message",
      code: "sms.multipart",
      severity: "info",
      params: { segments: 3 },
    });
  });

  it.each([
    ["SMSTO:+51987654321:Hola: mundo", { number: "+51987654321", message: "Hola: mundo" }],
    ["smsto:+51987654321", { number: "+51987654321" }],
    ["SMSTO:+51987654321:", { number: "+51987654321" }],
    ["sms:+51987654321?body=Hola%20mundo", { number: "+51987654321", message: "Hola mundo" }],
    ["sms:+51987654321&body=Hola", { number: "+51987654321", message: "Hola" }],
    ["sms:+51987654321,+51911111111", { number: "+51987654321" }],
  ])("parses %j", (payload, input) => {
    expect(sms.parse(payload)).toEqual(input);
  });
});

describe("WhatsApp numbers", () => {
  it("warns that a landline may not have WhatsApp", () => {
    const { warnings } = whatsapp.build({ phone: "01 234 5678", defaultCountry: "PE" });
    expect(warnings).toContainEqual(
      expect.objectContaining({ field: "phone", code: "phone.not_mobile", severity: "warn" }),
    );
  });

  it.each([
    ["987 654 321", "PE"],
    ["55 1234 5678", "MX"],
  ])("accepts the mobile %s (%s) quietly", (number, country) => {
    const { warnings } = whatsapp.build({ phone: number, defaultCountry: country });
    expect(warnings.map((w) => w.code)).not.toContain("phone.not_mobile");
  });

  it("drops the leading 0 of a number typed after the country code", () => {
    expect(whatsapp.build({ phone: "+51 0987654321" }).payload).toBe("https://wa.me/51987654321");
  });
});

describe("COUNTRY_PLANS", () => {
  it.each(Object.entries(COUNTRY_PLANS))(
    "the %s example is a valid number there",
    (country, plan) => {
      const result = normalizePhoneNumber(plan.example, country);
      expect(result.ok && result.warnings.filter((w) => w.severity !== "info")).toEqual([]);
    },
  );
});
