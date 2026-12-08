import { expect, test } from "vitest";
import { withPrintSize } from "./svgSize";

const SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-6 -6 45 51" width="472" height="534.933"><path d="M0 0h1v1z" width="9"/></svg>';

test("puts the printed size in millimetres on the root only", () => {
  expect(withPrintSize(SVG, 40, 45.333)).toBe(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-6 -6 45 51" width="40mm" height="45.33mm"><path d="M0 0h1v1z" width="9"/></svg>',
  );
});

test("refuses markup without a root size", () => {
  expect(() => withPrintSize('<svg viewBox="0 0 1 1"></svg>', 40, 40)).toThrow();
});
