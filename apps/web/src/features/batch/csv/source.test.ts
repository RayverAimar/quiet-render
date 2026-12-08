import { expect, test } from "vitest";
import { isCsvFile, looksBinary } from "./source";

test("CSV, TSV and text exports are accepted by name or type; images and workbooks are not", () => {
  expect(isCsvFile({ name: "mesas.csv", type: "" })).toBe(true);
  expect(isCsvFile({ name: "datos", type: "text/csv" })).toBe(true);
  expect(isCsvFile({ name: "hoja.TSV", type: "text/tab-separated-values" })).toBe(true);
  expect(isCsvFile({ name: "foto.png", type: "image/png" })).toBe(false);
  expect(isCsvFile({ name: "libro.xlsx", type: "application/vnd.ms-excel.sheet" })).toBe(false);
});

test("bytes that were never text are told apart from text with accents", () => {
  expect(looksBinary("numero,nombre\n1,Señora Ñuñoa\n")).toBe(false);
  expect(looksBinary("PK\u0003\u0004\0\0binary")).toBe(true);
  expect(looksBinary(`${"�".repeat(20)}abc`)).toBe(true);
  expect(looksBinary("una fila rara �\n")).toBe(false);
});
