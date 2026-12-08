import { expect, test } from "vitest";
import { shortness } from "./shortWindow";

test("a laptop window 450 px tall is short", () => {
  expect(shortness(450, 16)).toBe("short");
});

test("a phone held upright is not", () => {
  expect(shortness(800, 16)).toBeUndefined();
});

test("doubling the text size makes a tall phone short", () => {
  expect(shortness(900, 32)).toBe("short");
});

test("200% zoom on a laptop is tight", () => {
  expect(shortness(450, 32)).toBe("tight");
});
