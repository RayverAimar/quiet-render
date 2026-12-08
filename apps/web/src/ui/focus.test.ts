import { expect, test } from "vitest";
import { rove, wrapTab } from "./focus";

test("Tab wraps from the last stop to the first and Shift+Tab back", () => {
  expect(wrapTab(4, 3, false)).toBe(0);
  expect(wrapTab(4, 0, true)).toBe(3);
});

test("Tab inside the run is left to the browser", () => {
  expect(wrapTab(4, 1, false)).toBeUndefined();
  expect(wrapTab(4, 2, true)).toBeUndefined();
});

test("focus outside every stop enters at the near end", () => {
  expect(wrapTab(3, -1, false)).toBe(0);
  expect(wrapTab(3, -1, true)).toBe(2);
  expect(wrapTab(0, -1, false)).toBeUndefined();
});

test("arrows move along a row and wrap at its ends", () => {
  expect(rove(4, 0, "ArrowRight")).toBe(1);
  expect(rove(4, 3, "ArrowRight")).toBe(0);
  expect(rove(4, 0, "ArrowLeft")).toBe(3);
  expect(rove(4, 2, "Home")).toBe(0);
  expect(rove(4, 1, "End")).toBe(3);
});

test("other keys leave focus alone", () => {
  expect(rove(4, 1, "ArrowDown")).toBeUndefined();
  expect(rove(4, 1, "Enter")).toBeUndefined();
  expect(rove(0, 0, "ArrowRight")).toBeUndefined();
});
