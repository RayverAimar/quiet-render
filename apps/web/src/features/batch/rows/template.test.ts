import { expect, test } from "vitest";
import { fillTemplate, placeholdersOf, templateReady, unknownPlaceholders } from "./template";

const COLUMNS = ["numero", "Nombre Completo"];

test("placeholders are filled with the row's trimmed cells, matching names loosely", () => {
  expect(
    fillTemplate("https://example.com/mesa/{{numero}}?n={{ nombre completo }}", COLUMNS, [
      " 12 ",
      "Ana",
    ]),
  ).toBe("https://example.com/mesa/12?n=Ana");
});

test("an unknown placeholder stays as written and is reported once", () => {
  expect(fillTemplate("{{mesa}}-{{numero}}", COLUMNS, ["3", ""])).toBe("{{mesa}}-3");
  expect(placeholdersOf("{{a}}{{b}}{{a}}")).toEqual(["a", "b"]);
  expect(unknownPlaceholders("{{mesa}} {{NUMERO}} {{mesa}}", COLUMNS)).toEqual(["mesa"]);
});

test("text without placeholders is unchanged, single braces included", () => {
  expect(fillTemplate("{numero} y {{}", COLUMNS, ["1", "2"])).toBe("{numero} y {{}");
});

test("a template is ready only once it names columns that all exist", () => {
  expect(templateReady("", COLUMNS)).toBe(false);
  expect(templateReady("https://example.com/menu", COLUMNS)).toBe(false);
  expect(templateReady("https://example.com/{{mesa}}/{{numero}}", COLUMNS)).toBe(false);
  expect(templateReady("https://example.com/{{ NUMERO }}", COLUMNS)).toBe(true);
});
