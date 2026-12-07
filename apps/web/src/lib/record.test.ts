import { expect, test } from "vitest";
import { mapRecord } from "./record";

test("maps every key to its value, in order", () => {
  const record = mapRecord(["a", "bb"] as const, (key) => key.length);
  expect(record).toEqual({ a: 1, bb: 2 });
  expect(Object.keys(record)).toEqual(["a", "bb"]);
});
