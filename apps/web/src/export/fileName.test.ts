import { expect, test } from "vitest";
import { fileStem, sizeSuffix } from "./fileName";

test.each([
  ["https://menu.ejemplo.com", "menu-ejemplo-com"],
  ["ejemplo.com/carta", "ejemplo-com-carta"],
  ["https://www.Example.com/a/b/?utm=1#top", "example-com-a-b"],
  ["Café Ñandú, piso 2", "cafe-nandu-piso-2"],
  ["wifi Casa de Ana", "wifi-casa-de-ana"],
  ["  ", "qr"],
  ["日本語", "qr"],
  ["../../etc/passwd", "etc-passwd"],
  ["Łódź", "lodz"],
  ["Ševčík", "sevcik"],
  ["Øresund Straße", "oresund-strasse"],
  ["Đoàn Æsir Œuvre", "doan-aesir-oeuvre"],
  ["geo -12.0464 -77.0428", "geo-12.0464s-77.0428w"],
  ["geo 40.4168 3.7038", "geo-40.4168n-3.7038e"],
  ["tel +51 987 654 321", "tel-51987654321"],
  ["sms (01) 234-5678", "sms-012345678"],
  ["https://pizzeria.pe/pizza%20grande", "pizzeria-pe-pizza-grande"],
  ["https://facebook.com/profile.php?id=1234&utm_source=qr", "facebook-com-profile-php-id-1234"],
  ["https://example.com/%E0%A4%A", "example-com-e0-a4-a"],
])("%s becomes %s", (title, stem) => {
  expect(fileStem(title)).toBe(stem);
});

test("long titles are cut without a trailing dash", () => {
  const stem = fileStem(`${"palabra ".repeat(20)}`);
  expect(stem.length).toBeLessThanOrEqual(48);
  expect(stem).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
});

test("a title with no Latin form uses the given fallback", () => {
  expect(fileStem("日本", "qr-03")).toBe("qr-03");
});

test("the size goes into the name, in the unit it was chosen in", () => {
  expect(sizeSuffix({ unit: "px", px: 1024, cm: 5 })).toBe("1024px");
  expect(sizeSuffix({ unit: "cm", px: 1024, cm: 5 })).toBe("5cm");
  expect(sizeSuffix({ unit: "cm", px: 1024, cm: 2.5 })).toBe("2-5cm");
});
