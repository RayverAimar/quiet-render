import { describe, expect, test } from "vitest";
import { filterOptions, isTypeaheadKey, moveActive, searchKey, typeahead } from "./listboxKeys";

describe("moveActive", () => {
  test("arrows step one option and stop at the ends instead of wrapping", () => {
    expect(moveActive("ArrowDown", 0, 3)).toBe(1);
    expect(moveActive("ArrowDown", 2, 3)).toBe(2);
    expect(moveActive("ArrowUp", 1, 3)).toBe(0);
    expect(moveActive("ArrowUp", 0, 3)).toBe(0);
  });

  test("Home and End jump to the first and last option", () => {
    expect(moveActive("Home", 4, 9)).toBe(0);
    expect(moveActive("End", 0, 9)).toBe(8);
  });

  test("Page keys move ten options, clamped", () => {
    expect(moveActive("PageDown", 2, 30)).toBe(12);
    expect(moveActive("PageDown", 25, 30)).toBe(29);
    expect(moveActive("PageUp", 5, 30)).toBe(0);
  });

  test("other keys and empty lists move nothing", () => {
    expect(moveActive("Enter", 1, 3)).toBeUndefined();
    expect(moveActive("ArrowDown", 0, 0)).toBeUndefined();
  });
});

describe("typeahead", () => {
  const countries = ["Argentina", "Bolivia", "Brasil", "Chile", "Perú", "Puerto Rico"];

  test("finds the first option that starts with the query, ignoring case and accents", () => {
    expect(typeahead(countries, 0, "c")).toBe(3);
    expect(typeahead(countries, 0, "PERU")).toBe(4);
  });

  test("the same letter again steps through the matches and wraps", () => {
    expect(typeahead(countries, 1, "b")).toBe(2);
    expect(typeahead(countries, 2, "bb")).toBe(1);
  });

  test("a longer query keeps the option it already points at", () => {
    expect(typeahead(countries, 4, "pe")).toBe(4);
    expect(typeahead(countries, 4, "pu")).toBe(5);
  });

  test("no match leaves the active option alone", () => {
    expect(typeahead(countries, 2, "z")).toBeUndefined();
    expect(typeahead(countries, 2, "")).toBeUndefined();
  });
});

test("only single printable characters without shortcut modifiers type ahead", () => {
  expect(isTypeaheadKey("a", false)).toBe(true);
  expect(isTypeaheadKey("ñ", false)).toBe(true);
  expect(isTypeaheadKey("a", true)).toBe(false);
  expect(isTypeaheadKey("ArrowDown", false)).toBe(false);
  expect(isTypeaheadKey(" ", false)).toBe(false);
});

describe("filterOptions", () => {
  const countries = ["Perú (+51)", "Portugal (+351)", "España (+34)", "Estados Unidos (+1)"];

  test("matches anywhere in the label, ignoring case and accents", () => {
    expect(filterOptions(countries, "peru")).toEqual([0]);
    expect(filterOptions(countries, "ESPANA")).toEqual([2]);
    expect(filterOptions(countries, "51")).toEqual([0, 1]);
  });

  test("every word must match, and an empty query keeps the whole list", () => {
    expect(filterOptions(countries, "es uni")).toEqual([3]);
    expect(filterOptions(countries, "  ")).toEqual([0, 1, 2, 3]);
    expect(filterOptions(countries, "zz")).toEqual([]);
  });
});

describe("searchKey", () => {
  test("arrows, Home and End move through the matches instead of the text", () => {
    expect(searchKey("ArrowDown", 0, 3)).toEqual({ kind: "move", to: 1 });
    expect(searchKey("End", 0, 3)).toEqual({ kind: "move", to: 2 });
    expect(searchKey("Home", 2, 3)).toEqual({ kind: "move", to: 0 });
  });

  test("Enter picks the active match, Escape closes, letters edit the filter", () => {
    expect(searchKey("Enter", 1, 3)).toEqual({ kind: "choose" });
    expect(searchKey("Escape", 0, 0)).toEqual({ kind: "close" });
    expect(searchKey("a", 0, 3)).toBeUndefined();
    expect(searchKey(" ", 0, 3)).toBeUndefined();
  });

  test("with no matches there is nothing to move to or pick", () => {
    expect(searchKey("ArrowDown", 0, 0)).toBeUndefined();
    expect(searchKey("Enter", 0, 0)).toBeUndefined();
  });
});
