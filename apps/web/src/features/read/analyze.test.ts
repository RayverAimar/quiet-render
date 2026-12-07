import { describe, expect, test } from "vitest";
import { analyzePayload, levelOf, revealHidden } from "./analyze";

const EMV =
  "00020101021126360014com.example.pay0114+5199999999995204000053036045802PE5909Comercio16004Lima6304";

function codes(text: string): string[] {
  const analysis = analyzePayload(text);
  return analysis.kind === "payment" ? [] : (analysis.link?.findings ?? []).map((f) => f.code);
}

describe("analyzePayload", () => {
  test("a payment code exposes nothing but its kind and is a danger", () => {
    const analysis = analyzePayload(EMV);
    expect(analysis).toEqual({ kind: "payment" });
    expect(levelOf(analysis)).toBe("danger");
  });

  test("a plain https link is openable and clear", () => {
    const analysis = analyzePayload("https://ejemplo.com/carta");
    expect(analysis).toMatchObject({
      kind: "url",
      link: { href: "https://ejemplo.com/carta", host: "ejemplo.com", findings: [] },
      hidden: [],
    });
    expect(levelOf(analysis)).toBe("clear");
  });

  test("a lookalike of a bank's domain is a danger", () => {
    const analysis = analyzePayload("https://interbank-pe.top/login");
    expect(codes("https://interbank-pe.top/login")).toEqual(
      expect.arrayContaining(["url.brand_lookalike", "url.suspicious_tld"]),
    );
    expect(levelOf(analysis)).toBe("danger");
  });

  test("an http link is a caution", () => {
    expect(codes("http://ejemplo.com")).toContain("url.insecure_http");
    expect(levelOf(analyzePayload("http://ejemplo.com"))).toBe("caution");
  });

  test("a WhatsApp link can be opened; Wi-Fi and javascript: cannot", () => {
    expect(analyzePayload("https://wa.me/51999999999")).toMatchObject({
      kind: "whatsapp",
      link: { host: "wa.me" },
    });
    expect(analyzePayload("WIFI:T:WPA;S:Casa;P:secreto123;;")).toMatchObject({
      kind: "wifi",
      link: undefined,
    });
    const script = analyzePayload("javascript:alert(1)");
    expect(script.kind === "payment" ? undefined : script.link).toBeUndefined();
  });

  test("bidi overrides and zero-width characters are reported once each, with the code point", () => {
    const analysis = analyzePayload("https://ejemplo.com/‮gpj.exe​");
    expect(analysis.kind === "payment" ? [] : analysis.hidden).toEqual([
      { kind: "bidi_control", codePoint: "U+202E", severity: "danger" },
      { kind: "invisible", codePoint: "U+200B", severity: "warn" },
    ]);
    expect(codes("https://ejemplo.com/‮gpj.exe")).not.toContain("url.bidi_control");
    expect(levelOf(analysis)).toBe("danger");
  });
});

describe("links carried inside other content", () => {
  function embedded(text: string) {
    const analysis = analyzePayload(text);
    return analysis.kind === "payment" ? [] : analysis.embedded;
  }

  test("a contact's website that imitates a bank is a danger, and is not offered to open", () => {
    const text =
      "BEGIN:VCARD\r\nVERSION:3.0\r\nFN:Banco\r\nURL:https://bcp-pe.xyz/login\r\nEND:VCARD";
    const analysis = analyzePayload(text);
    expect(analysis).toMatchObject({ kind: "vcard", link: undefined });
    expect(embedded(text)).toEqual([
      expect.objectContaining({
        host: "bcp-pe.xyz",
        findings: expect.arrayContaining([
          expect.objectContaining({ code: "url.brand_lookalike" }),
        ]),
      }),
    ]);
    expect(levelOf(analysis)).toBe("danger");
  });

  test("a lookalike link in an event description is a danger", () => {
    const text = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "BEGIN:VEVENT",
      "SUMMARY:Pago",
      "DTSTART:20270115T150000",
      "DESCRIPTION:Paga en https://interbank-pe.top/pago.",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");
    const analysis = analyzePayload(text);
    expect(analysis.kind).toBe("event");
    expect(embedded(text).map((link) => link.href)).toEqual(["https://interbank-pe.top/pago"]);
    expect(levelOf(analysis)).toBe("danger");
  });

  test("links in plain text, SMS and email bodies are checked once each", () => {
    expect(embedded("Mira www.ejemplo.com y https://ejemplo.com/ (gracias)")).toHaveLength(2);
    expect(levelOf(analyzePayload("SMSTO:+51999999999:Entra a http://ejemplo.com"))).toBe(
      "caution",
    );
    expect(
      levelOf(analyzePayload("mailto:a@ejemplo.com?body=Paga%20en%20https%3A%2F%2Fbcp-pe.xyz")),
    ).toBe("danger");
  });

  test("a contact without links stays clear", () => {
    const text = "BEGIN:VCARD\r\nVERSION:3.0\r\nFN:Ana\r\nTEL:+51999999999\r\nEND:VCARD";
    expect(embedded(text)).toEqual([]);
    expect(levelOf(analyzePayload(text))).toBe("clear");
  });
});

describe("revealHidden", () => {
  test("splits hidden characters out of the text, keeping emoji joiners and newlines", () => {
    expect(revealHidden("a‮b​c\n👩‍💻")).toEqual([
      { at: 0, text: "a" },
      { at: 1, codePoint: "U+202E" },
      { at: 2, text: "b" },
      { at: 3, codePoint: "U+200B" },
      { at: 4, text: "c\n👩‍💻" },
    ]);
  });

  test("leaves ordinary text whole", () => {
    expect(revealHidden("Hola, mundo")).toEqual([{ at: 0, text: "Hola, mundo" }]);
  });
});
