import { expect, test } from "vitest";
import { fileStem } from "./fileName";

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
