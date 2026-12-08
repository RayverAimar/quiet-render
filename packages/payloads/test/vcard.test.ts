import { describe, expect, it } from "vitest";
import { type VCardInput, vcard } from "../src";

const crlf = (...lines: string[]) => `${lines.join("\r\n")}\r\n`;

const FULL: VCardInput = {
  firstName: "José",
  lastName: "Pérez",
  organization: "Panadería; El Sol, S.A.",
  title: "Gerente",
  phones: [
    { number: "+51 987 654 321", type: "cell" },
    { number: "01 234 5678", type: "work" },
  ],
  emails: [{ address: "jose@ejemplo.pe", type: "work" }],
  urls: ["ejemplo.pe"],
  addresses: [
    {
      street: "Av. Larco 123",
      locality: "Miraflores",
      region: "Lima",
      postalCode: "15074",
      country: "Perú",
      type: "work",
    },
  ],
  note: "Línea 1\nLínea 2, fin",
};

describe("vcard build", () => {
  it("writes a vCard 3.0 with escaping and CRLF", () => {
    const { payload, warnings } = vcard.build(FULL);
    expect(payload).toBe(
      crlf(
        "BEGIN:VCARD",
        "VERSION:3.0",
        "N:Pérez;José;;;",
        "FN:José Pérez",
        "ORG:Panadería\\; El Sol\\, S.A.",
        "TITLE:Gerente",
        "TEL;TYPE=CELL:+51 987 654 321",
        "TEL;TYPE=WORK,VOICE:01 234 5678",
        "EMAIL;TYPE=INTERNET,WORK:jose@ejemplo.pe",
        "URL:https://ejemplo.pe",
        "ADR;TYPE=WORK:;;Av. Larco 123;Miraflores;Lima;15074;Perú",
        "NOTE:Línea 1\\nLínea 2\\, fin",
        "END:VCARD",
      ),
    );
    expect(warnings).toEqual([{ field: "urls.0", code: "url.scheme_added", severity: "info" }]);
  });

  it("uses the organization as FN when there is no name", () => {
    expect(vcard.build({ organization: "Café Ñandú" }).payload).toBe(
      crlf("BEGIN:VCARD", "VERSION:3.0", "N:;;;;", "FN:Café Ñandú", "ORG:Café Ñandú", "END:VCARD"),
    );
  });

  it("escapes backslashes", () => {
    expect(vcard.build({ firstName: "a\\b" }).payload).toContain("FN:a\\\\b\r\n");
  });

  it("folds long lines at 75 octets without splitting UTF-8 sequences", () => {
    const note = "ñ".repeat(100) + "🎉".repeat(30);
    const { payload } = vcard.build({ firstName: "Ana", note });
    for (const line of payload.split("\r\n")) {
      expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    }
    expect(payload).toContain("\r\n ");
    expect(vcard.parse(payload)?.note).toBe(note);
  });

  it.each([
    [{}, [{ field: "firstName", code: "vcard.name_required" }]],
    [
      { firstName: "Ana", phones: [{ number: "" }] },
      [{ field: "phones.0.number", code: "required" }],
    ],
    [
      { firstName: "Ana", phones: [{ number: "987-ABC" }] },
      [{ field: "phones.0.number", code: "phone.invalid_characters" }],
    ],
    [
      { firstName: "Ana", emails: [{ address: "ana@" }] },
      [
        {
          field: "emails.0.address",
          code: "email.invalid_address",
          params: { address: expect.any(String) },
        },
      ],
    ],
    [
      { firstName: "Ana", urls: ["javascript:alert(1)"] },
      [{ field: "urls.0", code: "url.dangerous_scheme" }],
    ],
    [{ firstName: "Ana\nMaría" }, [{ field: "firstName", code: "text.newline_not_allowed" }]],
  ] satisfies [VCardInput, unknown[]][])("validates %j", (input, issues) => {
    expect(vcard.validate(input)).toEqual(issues);
  });
});

describe("vcard parse", () => {
  it("round-trips the full card", () => {
    expect(vcard.parse(vcard.build(FULL).payload)).toEqual({
      ...FULL,
      urls: ["https://ejemplo.pe"],
    });
  });

  it("reads vCard 2.1 style types, LF line endings and folded lines", () => {
    const payload = [
      "BEGIN:VCARD",
      "VERSION:2.1",
      "N:Quispe;Rosa",
      "FN:Rosa Quispe Mamani",
      "TEL;CELL:+51987654321",
      "TEL;TYPE=fax:+5112345678",
      "item1.EMAIL;type=INTERNET;type=HOME:rosa@ejemplo.pe",
      "NOTE:primera parte",
      "  y segunda",
      "X-CUSTOM:ignorado",
      "END:VCARD",
    ].join("\n");
    expect(vcard.parse(payload)).toEqual({
      lastName: "Quispe",
      firstName: "Rosa",
      formattedName: "Rosa Quispe Mamani",
      phones: [
        { number: "+51987654321", type: "cell" },
        { number: "+5112345678", type: "fax" },
      ],
      emails: [{ address: "rosa@ejemplo.pe", type: "home" }],
      note: "primera parte y segunda",
    });
  });

  it("rejects non-vCard content", () => {
    expect(vcard.parse("BEGIN:VCALENDAR\r\nEND:VCALENDAR")).toBeNull();
    expect(vcard.parse("hola")).toBeNull();
  });
});
