import { describe, expect, it } from "vitest";
import { type EmailInput, email } from "../src";

describe("email build", () => {
  it.each([
    [{ to: "ana@ejemplo.pe" }, "mailto:ana@ejemplo.pe"],
    [
      {
        to: "ana@ejemplo.pe",
        subject: "Reserva & consulta",
        body: "Hola,\nquiero 2 mesas.\n¿Hay?",
      },
      "mailto:ana@ejemplo.pe?subject=Reserva%20%26%20consulta&body=Hola%2C%0D%0Aquiero%202%20mesas.%0D%0A%C2%BFHay%3F",
    ],
    [
      {
        to: "ana+reservas@ejemplo.pe",
        cc: ["b@ejemplo.pe", "c@ejemplo.pe"],
        bcc: ["d@ejemplo.pe"],
      },
      "mailto:ana+reservas@ejemplo.pe?cc=b@ejemplo.pe,c@ejemplo.pe&bcc=d@ejemplo.pe",
    ],
    [
      { to: "josé@ñandú.pe", subject: "100% 🎉" },
      "mailto:jos%C3%A9@%C3%B1and%C3%BA.pe?subject=100%25%20%F0%9F%8E%89",
    ],
    [{ to: "a@b.pe", body: "x\r\ny\rz" }, "mailto:a@b.pe?body=x%0D%0Ay%0D%0Az"],
  ] satisfies [EmailInput, string][])("%j", (input, payload) => {
    expect(email.build(input).payload).toBe(payload);
  });

  it.each([
    [{ to: "" }, [{ field: "to", code: "required" }]],
    [{ to: "ana" }, [{ field: "to", code: "email.invalid_address", params: { address: "ana" } }]],
    [
      { to: "ana@ejemplo" },
      [{ field: "to", code: "email.invalid_address", params: { address: "ana@ejemplo" } }],
    ],
    [
      { to: "a b@ejemplo.pe" },
      [{ field: "to", code: "email.invalid_address", params: { address: "a b@ejemplo.pe" } }],
    ],
    [
      { to: "a@b.pe", cc: ["mal"] },
      [{ field: "cc.0", code: "email.invalid_address", params: { address: "mal" } }],
    ],
    [{ to: "a@b.pe", subject: "a\nb" }, [{ field: "subject", code: "text.newline_not_allowed" }]],
  ] satisfies [EmailInput, unknown[]][])("validates %j", (input, issues) => {
    expect(email.validate(input)).toEqual(issues);
  });
});

describe("email parse", () => {
  it.each([
    ["mailto:ana@ejemplo.pe", { to: "ana@ejemplo.pe" }],
    [
      "MAILTO:ana@ejemplo.pe?Subject=Hola%20a%20todos&body=l%C3%ADnea%201%0D%0Al%C3%ADnea%202",
      { to: "ana@ejemplo.pe", subject: "Hola a todos", body: "línea 1\nlínea 2" },
    ],
    [
      "mailto:a@b.pe,c@d.pe?cc=e@f.pe&bcc=g@h.pe",
      { to: "a@b.pe", cc: ["c@d.pe", "e@f.pe"], bcc: ["g@h.pe"] },
    ],
    ["mailto:?to=a@b.pe&subject=x", { to: "a@b.pe", subject: "x" }],
    [
      "MATMSG:TO:ana@ejemplo.pe;SUB:Hola\\; mundo;BODY:Texto;;",
      { to: "ana@ejemplo.pe", subject: "Hola; mundo", body: "Texto" },
    ],
  ] satisfies [string, EmailInput][])("%s", (payload, input) => {
    expect(email.parse(payload)).toEqual(input);
  });

  it.each(["mailto:", "mailto:a@b.pe?subject=%E0", "https://ejemplo.pe"])(
    "rejects %s",
    (payload) => {
      expect(email.parse(payload)).toBeNull();
    },
  );
});
