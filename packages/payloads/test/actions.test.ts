import { describe, expect, it } from "vitest";
import {
  actionFindings,
  detectPaymentPayload,
  email,
  sms,
  text,
  url,
  vcard,
  whatsapp,
} from "../src";

const codes = (warnings: readonly { code: string }[]) => warnings.map((w) => w.code);

describe("text that phones act on", () => {
  it.each([
    ["https://paypa1.com/login", "url.brand_lookalike"],
    ["paypa1.com", "url.brand_lookalike"],
    ["Entra a https://viabcp-seguro.com/clave para validar", "url.brand_lookalike"],
    ["data:text/html,<script>alert(1)</script>", "url.dangerous_scheme"],
    ["tel:*21*987654321%23", "phone.service_code"],
    ["tel:*21*987654321#", "phone.service_code"],
    ["SMSTO:*123#:hola", "phone.service_code"],
    ["tel:%2A21%2A987654321%23%ZZ", "phone.service_code"],
    ["https://paypal.com\\@evil.com/", "url.backslash"],
  ])("flags %j as dangerous", (value, code) => {
    const { warnings } = text.build({ text: value });
    expect(warnings).toContainEqual(
      expect.objectContaining({ field: "text", code, severity: "danger" }),
    );
  });

  it("asks for a second look at an open WiFi network", () => {
    const { warnings } = text.build({ text: "WIFI:T:nopass;S:Cafe;;" });
    expect(warnings).toContainEqual(
      expect.objectContaining({ code: "wifi.open_network", severity: "warn" }),
    );
  });

  it("does not read an ordinary note as an app link", () => {
    expect(codes(text.build({ text: "Nota:hola" }).warnings)).toEqual([]);
  });

  it("lists each risky link once", () => {
    const { warnings } = text.build({ text: "Mira http://a.example y http://a.example." });
    expect(codes(warnings)).toEqual(["url.insecure_http"]);
  });

  it.each([
    "bitcoin:bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq?amount=0.01",
    "ethereum:0x89205A3A3b2A69De6Dbf7f01ED13B2108B2c43e7",
    "upi://pay?pa=tienda@upi&am=10",
    "yape://pagar?monto=10",
    "https://paypal.me/tienda/10",
    "Págame aquí: lightning:lnbc10u1p3",
  ])("refuses the payment link %j like a payment code", (value) => {
    expect(text.validate({ text: value })).toEqual([
      { field: "payload", code: "payment_payload_refused" },
    ]);
  });

  it("keeps the word bitcoin in a sentence", () => {
    expect(text.validate({ text: "Aceptamos pago en bitcoin: pregunta en caja" })).toEqual([]);
  });
});

describe("message bodies", () => {
  it("checks the links inside an email body", () => {
    const { warnings } = email.build({ to: "a@ejemplo.pe", body: "Ve a https://paypa1.com" });
    expect(warnings).toContainEqual(
      expect.objectContaining({ field: "body", code: "url.brand_lookalike" }),
    );
  });

  it("refuses a payment link in an SMS on its field", () => {
    expect(sms.validate({ number: "+51987654321", message: "Paga en upi://pay?pa=x@y" })).toEqual([
      { field: "message", code: "payment_payload_refused" },
    ]);
  });

  it("refuses a payment link in a WhatsApp opening message", () => {
    expect(
      whatsapp.validate({
        phone: "+51987654321",
        text: "bitcoin:bc1qar0srrr7xfkvy5l643lydnw9re59",
      }),
    ).toEqual([{ field: "text", code: "payment_payload_refused" }]);
  });

  it("checks links in a contact note", () => {
    const { warnings } = vcard.build({ firstName: "Ana", note: "Mi web: http://ana.example" });
    expect(warnings).toContainEqual(
      expect.objectContaining({ field: "note", code: "url.insecure_http" }),
    );
  });
});

describe("payment links", () => {
  it.each([
    ["bitcoin:1BoatSLRHtKNngkdXEeobR76b53LETtpyT", "payment_link"],
    ["plin://pagar", "payment_link"],
    ["Mi PayPal: paypal.me/ana", "payment_link_embedded"],
  ])("detects %j", (value, reason) => {
    expect(detectPaymentPayload(value)).toMatchObject({ isPayment: true, reason });
  });

  it.each(["https://www.paypal.com/signin", "bitcoin es una moneda", "https://ejemplo.pe/pay"])(
    "leaves %j alone",
    (value) => {
      expect(detectPaymentPayload(value).isPayment).toBe(false);
    },
  );
});

describe("links built from the Link form", () => {
  it("resolves a backslash before the host and flags it", () => {
    const { payload, warnings } = url.build({ url: "https://paypal.com\\@evil.com/" });
    expect(payload).toBe("https://paypal.com/@evil.com/");
    expect(codes(warnings)).toContain("url.backslash");
  });

  it("lowercases the scheme and host but not the path", () => {
    const { payload, warnings } = url.build({ url: "HTTPS://Example.COM/Carta?Mesa=1" });
    expect(payload).toBe("https://example.com/Carta?Mesa=1");
    expect(codes(warnings)).not.toContain("url.reencoded");
  });

  it("percent-encodes a contact's website", () => {
    const { payload } = vcard.build({ firstName: "Ana", urls: ["Ejemplo.pe/mi carta"] });
    expect(payload).toContain("URL:https://ejemplo.pe/mi%20carta\r\n");
  });
});

describe("action payloads typed where they are not expected", () => {
  it.each(["tel:*21*5551234#", "TEL:%2A21%2A5551234%23"])(
    "flags %j in the Link kind as a dangerous service code",
    (value) => {
      expect(url.build({ url: value }).warnings).toContainEqual(
        expect.objectContaining({ code: "phone.service_code", severity: "danger" }),
      );
    },
  );

  it("does not flag an ordinary tel link as a service code", () => {
    expect(codes(url.build({ url: "tel:+51987654321" }).warnings)).not.toContain(
      "phone.service_code",
    );
  });

  it("treats a WIFI payload in a body as it does in Text", () => {
    const body = "WIFI:T:nopass;S:Cafe;;";
    const inText = codes(text.build({ text: body }).warnings).sort();
    expect(inText).toEqual(["text.interpreted_as_other_type", "wifi.open_network"]);
    expect(codes(sms.build({ number: "+51987654321", message: body }).warnings)).toEqual(
      expect.arrayContaining(inText),
    );
    expect(codes(email.build({ to: "a@b.pe", body }).warnings)).toEqual(
      expect.arrayContaining(inText),
    );
    expect(codes(whatsapp.build({ phone: "+51987654321", text: body }).warnings)).toEqual(
      expect.arrayContaining(inText),
    );
  });

  it("flags a service code inside a body as dangerous", () => {
    const { warnings } = sms.build({ number: "+51987654321", message: "tel:*21*5551234#" });
    expect(warnings).toContainEqual(
      expect.objectContaining({ code: "phone.service_code", severity: "danger" }),
    );
  });

  it("leaves an ordinary body alone", () => {
    expect(codes(sms.build({ number: "+51987654321", message: "Nota:hola" }).warnings)).toEqual([]);
  });
});

describe("actionFindings", () => {
  it.each([
    ["javascript:alert(1)", ["url.dangerous_scheme"]],
    ["tel:*21*987654321#", ["phone.service_code"]],
    ["WIFI:T:nopass;S:Cafe;;", ["wifi.open_network"]],
    ["ftp://files.ejemplo.pe/a.zip", ["url.non_web_scheme"]],
    ["Nota:hola", []],
    ["Mira https://paypa1.com", []],
  ])("judges %j as a whole", (value, expected) => {
    expect(codes(actionFindings("payload", value))).toEqual(expected);
  });
});
