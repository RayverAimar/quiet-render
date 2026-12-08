import { expect, test } from "vitest";
import { looksLikeHeader } from "./header";

test("a row of names above rows with numbers or links is a header", () => {
  expect(
    looksLikeHeader([
      ["numero", "nombre"],
      ["1", "Mesa 1"],
      ["2", "Mesa 2"],
    ]),
  ).toBe(true);
  expect(
    looksLikeHeader([
      ["Mesa", "Enlace"],
      ["Terraza", "example.com/a"],
    ]),
  ).toBe(true);
  expect(looksLikeHeader([["Nombre"], ["Ana"], ["Luis"]])).toBe(true);
});

test("content in the first row means there is no header", () => {
  expect(looksLikeHeader([["https://a.com"], ["https://b.com"]])).toBe(false);
  expect(
    looksLikeHeader([
      ["1", "Mesa 1"],
      ["2", "Mesa 2"],
    ]),
  ).toBe(false);
  expect(looksLikeHeader([["Ana"], ["Luis"], ["Rosa"]])).toBe(false);
  expect(
    looksLikeHeader([
      ["Ana", "ana@example.com"],
      ["Luis", "luis@example.com"],
    ]),
  ).toBe(false);
});

test("a single record is never taken as a header", () => {
  expect(looksLikeHeader([["numero", "nombre"]])).toBe(false);
  expect(looksLikeHeader([])).toBe(false);
});
