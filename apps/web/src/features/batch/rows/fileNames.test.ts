import { expect, test } from "vitest";
import { fileNames } from "./fileNames";

test("names come from the cell, cleaned like a single export's", () => {
  expect(fileNames(["Mesa 12", "Ñandú Café"], [1, 2], "png")).toEqual([
    "mesa-12.png",
    "nandu-cafe.png",
  ]);
});

test("repeated names get a counter in row order", () => {
  expect(fileNames(["Mesa", "mesa", "MESA", "mesa-2"], [1, 2, 3, 4], "svg")).toEqual([
    "mesa.svg",
    "mesa-2.svg",
    "mesa-3.svg",
    "mesa-2-2.svg",
  ]);
});

test("without a name the row number is padded so files sort in order", () => {
  expect(fileNames([undefined, "", "  "], [9, 10, 120], "png")).toEqual([
    "qr-009.png",
    "qr-010.png",
    "qr-120.png",
  ]);
});

test("a name with no Latin form falls back to the row number", () => {
  expect(fileNames(["Łódź", "日本"], [1, 3], "png")).toEqual(["lodz.png", "qr-3.png"]);
});
