import { expect, test } from "vitest";
import { guessDelimiter, parseCsv, toCsv, toTable } from "./parse";

test("quoted fields keep delimiters, doubled quotes and line breaks", () => {
  const csv = 'nombre,nota\r\n"Pérez, Ana","Dijo ""hola""\nluego se fue"\r\nLuis,ok\r\n';
  expect(parseCsv(csv)).toEqual([
    ["nombre", "nota"],
    ["Pérez, Ana", 'Dijo "hola"\nluego se fue'],
    ["Luis", "ok"],
  ]);
});

test("LF, CR and a missing final line break all end records; blank lines are dropped", () => {
  expect(parseCsv("a,b\n1,2\r3,4\n\n5,6")).toEqual([
    ["a", "b"],
    ["1", "2"],
    ["3", "4"],
    ["5", "6"],
  ]);
});

test("empty fields survive, a byte order mark does not", () => {
  expect(parseCsv('﻿a,,""\n,,')).toEqual([
    ["a", "", ""],
    ["", "", ""],
  ]);
});

test("semicolons and tabs are detected from the first line, ignoring quoted text", () => {
  expect(guessDelimiter('"a,b";c;d\n1;2;3')).toBe(";");
  expect(guessDelimiter("a\tb\n1\t2")).toBe("\t");
  expect(guessDelimiter("solo")).toBe(",");
  expect(parseCsv("mesa;url\n1;https://a.pe/1")).toEqual([
    ["mesa", "url"],
    ["1", "https://a.pe/1"],
  ]);
});

test("a table pads short rows and names columns without a header", () => {
  const records = [["numero", ""], ["1"], ["2", "x", "extra"]];
  expect(toTable({ records, hasHeader: true }, (n) => `Columna ${n}`)).toEqual({
    columns: ["numero", "Columna 2", "Columna 3"],
    rows: [
      ["1", "", ""],
      ["2", "x", "extra"],
    ],
  });
  expect(toTable({ records, hasHeader: false }, (n) => `C${n}`).rows).toHaveLength(3);
});

test("writing and reading back gives the same records", () => {
  const records = [
    ["a", 'con "comillas"', "línea\nnueva"],
    ["x,y", "", " espacio "],
  ];
  expect(parseCsv(toCsv(records))).toEqual(records);
});
