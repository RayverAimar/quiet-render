import { splitInvisible } from "@quiet-render/payloads";
import { describe, expect, test } from "vitest";
import { buildContent } from "../../content/build";
import { CONTENT } from "../../content/registry";
import { analyzePayload, asksBeforeOpening, leadsSomewhere, levelOf } from "./analyze";

const EMV =
  "00020101021126360014com.example.pay0114+5199999999995204000053036045802PE5909Comercio16004Lima6304";

function codes(text: string): string[] {
  const analysis = analyzePayload(text);
  return analysis.kind === "payment" ? [] : (analysis.link?.findings ?? []).map((f) => f.code);
}

describe("analyzePayload", () => {
  test("a payment code exposes nothing but its kind and is a danger", () => {
    const analysis = analyzePayload(EMV);
    expect(analysis).toEqual({ kind: "payment", link: false });
    expect(levelOf(analysis)).toBe("danger");
  });

  test("only a link with something to look at asks before opening", () => {
    expect(asksBeforeOpening(levelOf(analyzePayload("https://ejemplo.com/carta")))).toBe(false);
    expect(asksBeforeOpening(levelOf(analyzePayload("http://ejemplo.com/carta")))).toBe(true);
    expect(asksBeforeOpening(levelOf(analyzePayload("https://paypa1.com/login")))).toBe(true);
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
      { code: "text.bidi_control", kind: "bidi_control", codePoint: "U+202E", severity: "danger" },
      {
        code: "text.invisible_character",
        kind: "invisible",
        codePoint: "U+200B",
        severity: "warn",
      },
    ]);
    expect(codes("https://ejemplo.com/‮gpj.exe")).not.toContain("url.bidi_control");
    expect(levelOf(analysis)).toBe("danger");
  });
});

describe("addresses that are not web pages", () => {
  function opens(text: string): string[] {
    const analysis = analyzePayload(text);
    return analysis.kind === "payment" ? [] : analysis.opens.map((finding) => finding.code);
  }

  test.each([
    "javascript:alert(document.cookie)",
    "data:text/html,<script>alert(1)</script>",
    "vbscript:msgbox(1)",
    "file:///etc/passwd",
    "JavaScript:void(0)",
  ])("%s is a danger and is never offered to open", (text) => {
    const analysis = analyzePayload(text);
    expect(opens(text)).toEqual(["url.dangerous_scheme"]);
    expect(levelOf(analysis)).toBe("danger");
    expect(analysis.kind === "payment" ? undefined : analysis.link).toBeUndefined();
  });

  test("an ftp:// or app address is a caution, never clear", () => {
    expect(opens("ftp://files.ejemplo.pe/a.zip")).toEqual(["url.non_web_scheme"]);
    expect(levelOf(analyzePayload("ftp://files.ejemplo.pe/a.zip"))).toBe("caution");
    expect(levelOf(analyzePayload("smb://servidor/compartido"))).toBe("caution");
  });

  test("text that only looks like it starts with a scheme stays plain text", () => {
    for (const text of ["Nota:hola", "Hora: 18:00", "Hola mundo"]) {
      expect(opens(text)).toEqual([]);
      expect(levelOf(analyzePayload(text))).toBe("clear");
    }
  });

  test("a look-alike host is shown decoded, a LAN login is a caution", () => {
    const analysis = analyzePayload("https://xn--pypal-4ve.com/login");
    expect(analysis.kind === "payment" ? undefined : analysis.link?.displayHost).toBe("pаypal.com");
    expect(levelOf(analyzePayload("http://192.168.0.1/login"))).toBe("caution");
  });

  test("a WiFi password is located so it can be masked, and WiFi leads nowhere", () => {
    const text = "WIFI:T:WPA;S:Casa;P:secreto123;;";
    const analysis = analyzePayload(text);
    if (analysis.kind === "payment" || !analysis.secret) throw new Error("no secret");
    const { at, length } = analysis.secret;
    expect(text.slice(at, at + length)).toBe("secreto123");
    expect(leadsSomewhere(analysis)).toBe(false);
    expect(leadsSomewhere(analyzePayload("https://ejemplo.com"))).toBe(true);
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

describe("what the phone does on its own", () => {
  test.each(["tel:*21*987654321%23", "tel:**21*987654321#", "TEL:*#06#"])(
    "%s dials a service code: a danger, named as a call",
    (text) => {
      const analysis = analyzePayload(text);
      expect(analysis.kind).toBe("phone");
      expect(analysis.kind === "payment" ? [] : analysis.opens.map((f) => f.code)).toEqual([
        "phone.service_code",
      ]);
      expect(levelOf(analysis)).toBe("danger");
    },
  );

  test("a plain number stays clear", () => {
    expect(levelOf(analyzePayload("tel:+51987654321"))).toBe("clear");
  });

  test("an open WiFi network is a caution", () => {
    expect(levelOf(analyzePayload("WIFI:T:nopass;S:Cafe;;"))).toBe("caution");
    expect(levelOf(analyzePayload("WIFI:T:WPA;S:Casa;P:secreto123;;"))).toBe("clear");
  });

  test.each([
    "bitcoin:bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq?amount=0.5",
    "upi://pay?pa=tienda@upi&am=100",
    "yape://pagar?monto=20",
    "https://paypal.me/tienda/25",
  ])("the payment link %s is a payment, marked as a link", (text) => {
    const analysis = analyzePayload(text);
    expect(analysis).toEqual({ kind: "payment", link: true });
    expect(levelOf(analysis)).toBe("danger");
  });

  test("a backslash before the host is a danger", () => {
    expect(codes("https://paypal.com\\@evil.com/")).toContain("url.backslash");
    expect(levelOf(analyzePayload("https://paypal.com\\@evil.com/"))).toBe("danger");
  });
});

describe("summaries", () => {
  function summary(text: string) {
    const analysis = analyzePayload(text);
    return analysis.kind === "payment" ? undefined : analysis.summary;
  }

  test("a WiFi code names the network, its security and its password", () => {
    expect(summary("WIFI:T:WPA;S:Casa;P:secreto123;H:true;;")).toEqual({
      kind: "wifi",
      network: "Casa",
      security: "WPA",
      password: "secreto123",
      hidden: true,
    });
  });

  test("an event gives its title, start and end", () => {
    const text = [
      "BEGIN:VCALENDAR",
      "BEGIN:VEVENT",
      "SUMMARY:Feria",
      "DTSTART:20270115T150000",
      "DTEND:20270115T180000",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");
    expect(summary(text)).toMatchObject({
      kind: "event",
      title: "Feria",
      start: { date: "2027-01-15", time: "15:00" },
      end: { date: "2027-01-15", time: "18:00" },
      utc: false,
    });
  });

  test("a contact gives its name, phones and email", () => {
    const text =
      "BEGIN:VCARD\r\nVERSION:3.0\r\nN:Quispe;Ana;;;\r\nFN:Ana Quispe\r\nTEL;TYPE=CELL:+51987654321\r\nEMAIL:ana@ejemplo.pe\r\nEND:VCARD";
    expect(summary(text)).toEqual({
      kind: "vcard",
      name: "Ana Quispe",
      organization: undefined,
      phones: ["+51987654321"],
      emails: ["ana@ejemplo.pe"],
    });
  });

  test("a link has no summary", () => {
    expect(summary("https://ejemplo.com")).toBeUndefined();
  });
});

describe("what Read reveals in the text", () => {
  const marked = (text: string) =>
    splitInvisible(text).flatMap((piece) => ("codePoint" in piece ? [piece.codePoint] : []));

  test.each([
    ["https://pay\u200Dpal.com", "U+200D"],
    ["Hola\u200Cmundo", "U+200C"],
    ["Hola\u{E0041}\u{E0064}", "U+E0041"],
    ["Paga aquí\u2028https://ejemplo.com", "U+2028"],
    ["Fin\u2029", "U+2029"],
  ])("%j shows a marker where %s sits", (text, codePoint) => {
    expect(marked(text)).toContain(codePoint);
  });

  test("every hidden character Read reports has a marker in the text", () => {
    for (const text of ["a\u202Eb\u200Bc", "pay\u200Dpal", "x\u{E0001}y", "Hola\u061Cmundo"]) {
      const analysis = analyzePayload(text);
      const hidden = analysis.kind === "payment" ? [] : analysis.hidden;
      expect(hidden.length).toBeGreaterThan(0);
      for (const finding of hidden) expect(marked(text)).toContain(finding.codePoint);
    }
  });

  test("emoji joiners, flags and line breaks stay as they are", () => {
    expect(marked("👩‍💻 🏴󠁧󠁢󠁳󠁣󠁴󠁿\nHola\tmundo")).toEqual([]);
  });
});

describe("Read and Create judge the same text the same way", () => {
  test.each([
    ["javascript:alert(1)", "url.dangerous_scheme"],
    ["tel:*21*987654321#", "phone.service_code"],
    ["WIFI:T:nopass;S:Cafe;;", "wifi.open_network"],
  ])("%j", (text, code) => {
    const analysis = analyzePayload(text);
    const read = analysis.kind === "payment" ? [] : analysis.opens.map((f) => f.code);
    const spec = CONTENT.text;
    const created = buildContent(spec, { ...spec.empty, text })
      .warnings.map((f) => f.code)
      .filter((found) => found !== "text.interpreted_as_other_type");
    expect(read).toEqual([code]);
    expect(created).toEqual(read);
  });
});
