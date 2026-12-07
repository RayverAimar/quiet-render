import { expect, test } from "vitest";
import { hrefFor, parseHash } from "./router";

test.each([
  ["", "/"],
  ["#", "/"],
  ["#/", "/"],
  ["#/saved", "/saved"],
  ["#/saved/", "/saved"],
  ["#/batch?x=1", "/batch"],
  ["#content", "/"],
])("%j opens %s", (hash, path) => {
  expect(parseHash(hash)).toEqual({ path, share: undefined });
});

test("a share fragment opens Create with the encoded design", () => {
  expect(parseHash("#d=eJyrVkrLz1eyUkpKLFKqBQAdegQ0")).toEqual({
    path: "/",
    share: "eJyrVkrLz1eyUkpKLFKqBQAdegQ0",
  });
  expect(parseHash("#d=")).toEqual({ path: "/", share: undefined });
});

test("hrefFor round-trips through parseHash", () => {
  expect(parseHash(hrefFor("/about")).path).toBe("/about");
});
