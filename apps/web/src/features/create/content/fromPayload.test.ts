import { describe, expect, test } from "vitest";
import { buildContent } from "../../../content/build";
import { CONTENT } from "../../../content/registry";
import { INITIAL_CONTENT } from "../../../content/state";
import { contentFromPayload } from "./fromPayload";

const EMV =
  "00020101021126360014com.example.pay0114+5199999999995204000053036045802PE5909Comercio16004Lima6304";

function rebuilt(payload: string): string {
  const state = contentFromPayload(payload);
  return buildContent(CONTENT[state.type], state.drafts[state.type]).payload;
}

describe("contentFromPayload", () => {
  test.each([
    ["url", "https://ejemplo.com/carta"],
    ["text", "Mesa 12"],
    ["wifi", "WIFI:T:WPA;S:Casa;P:secreto123;;"],
    ["whatsapp", "https://wa.me/51999999999?text=Hola"],
    ["email", "mailto:hola@ejemplo.com?subject=Reserva"],
    ["sms", "SMSTO:+51999999999:Llego en 5"],
    ["phone", "tel:+5112345678"],
    ["geo", "geo:-12.0464,-77.0428"],
  ])("a %s payload opens as that type and builds back to itself", (type, payload) => {
    expect(contentFromPayload(payload).type).toBe(type);
    expect(rebuilt(payload)).toBe(payload);
  });

  test("a contact keeps its name, phone and email", () => {
    const state = contentFromPayload(
      "BEGIN:VCARD\r\nVERSION:3.0\r\nN:Pérez;Ana;;;\r\nFN:Ana Pérez\r\nTEL;TYPE=CELL:+51999999999\r\nEMAIL:ana@ejemplo.com\r\nEND:VCARD",
    );
    expect(state.type).toBe("vcard");
    expect(state.drafts.vcard).toMatchObject({
      firstName: "Ana",
      lastName: "Pérez",
      mobile: "+51999999999",
      email: "ana@ejemplo.com",
    });
  });

  test("a floating event keeps its wall-clock times", () => {
    const state = contentFromPayload(
      "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nSUMMARY:Cena\r\nDTSTART:20261231T200000\r\nDTEND:20261231T230000\r\nEND:VEVENT\r\nEND:VCALENDAR",
    );
    expect(state.type).toBe("event");
    expect(state.drafts.event).toMatchObject({
      title: "Cena",
      startDate: "2026-12-31",
      startTime: "20:00",
      endTime: "23:00",
      timeZone: "floating",
    });
  });

  test("a payment payload opens an empty editor", () => {
    expect(contentFromPayload(EMV)).toEqual(INITIAL_CONTENT);
  });
});
