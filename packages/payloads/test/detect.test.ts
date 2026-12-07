import { describe, expect, it } from "vitest";
import { detectContentType } from "../src";

describe("detectContentType", () => {
  it.each([
    ["WIFI:T:WPA;S:Casa;P:secreto123;;", "wifi"],
    ["BEGIN:VCARD\r\nVERSION:3.0\r\nFN:Ana\r\nEND:VCARD", "vcard"],
    [
      "BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nDTSTART:20260101T100000\r\nEND:VEVENT\r\nEND:VCALENDAR",
      "event",
    ],
    ["mailto:ana@ejemplo.pe", "email"],
    ["MATMSG:TO:ana@ejemplo.pe;SUB:x;BODY:y;;", "email"],
    ["SMSTO:+51987654321:Hola", "sms"],
    ["sms:+51987654321?body=Hola", "sms"],
    ["tel:+51987654321", "phone"],
    ["geo:-12.0464,-77.0428", "geo"],
    ["https://wa.me/51987654321?text=Hola", "whatsapp"],
    ["https://ejemplo.pe/carta", "url"],
    ["HTTP://EJEMPLO.PE", "url"],
    ["ejemplo.pe", "text"],
    ["Hola mundo", "text"],
    ["", "text"],
    ["WIFI:T:WPA2-EAP;S:Corp;E:PEAP;;", "text"],
  ])("%j → %s", (payload, type) => {
    expect(detectContentType(payload).type).toBe(type);
  });

  it("returns the parsed input", () => {
    expect(detectContentType("tel:+51987654321")).toEqual({
      type: "phone",
      input: { number: "+51987654321" },
    });
  });

  it("puts payment detection first and never returns the payload", () => {
    const result = detectContentType("00020101021126110007pe.test530360463040000");
    expect(result).toEqual({
      type: "payment",
      detection: { isPayment: true, confidence: "medium", reason: "emv_mpm_invalid_crc" },
    });
  });
});
