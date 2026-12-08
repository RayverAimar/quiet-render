import { expect, test } from "vitest";
import { guessForm, rowDraft, rowIsBlank } from "./forms";

test("headers in either language pick each field's column, once", () => {
  const { columns } = guessForm("vcard", ["Nombre", "Apellidos", "Correo", "Celular", "Empresa"]);
  expect(columns).toMatchObject({
    firstName: 0,
    lastName: 1,
    email: 2,
    mobile: 3,
    organization: 4,
    website: null,
  });
  expect(guessForm("wifi", ["SSID", "Clave"]).columns).toEqual({ ssid: 0, password: 1 });
});

test("a row's draft takes cells for mapped fields and the fixed choices for the rest", () => {
  const form = guessForm("wifi", ["red", "clave"]);
  expect(rowDraft("wifi", form, [" Casa ", "x"])).toMatchObject({
    ssid: "Casa",
    password: "x",
    security: "WPA",
    hidden: false,
  });
  expect(rowIsBlank("wifi", form, [" ", ""])).toBe(true);
  expect(rowIsBlank("wifi", form, ["Casa", ""])).toBe(false);
});
