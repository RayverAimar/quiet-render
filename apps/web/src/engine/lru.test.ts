import { describe, expect, test } from "vitest";
import { createLru } from "./lru";

describe("createLru", () => {
  test("drops the least recently used entry past the cap", () => {
    const evicted: number[] = [];
    const lru = createLru<string, number>(2, (value) => evicted.push(value));
    lru.set("a", 1);
    lru.set("b", 2);
    lru.get("a");
    lru.set("c", 3);
    expect(lru.get("b")).toBeUndefined();
    expect(lru.get("a")).toBe(1);
    expect(lru.get("c")).toBe(3);
    expect(evicted).toEqual([2]);
  });

  test("setting a key again replaces it without evicting", () => {
    const evicted: number[] = [];
    const lru = createLru<string, number>(1, (value) => evicted.push(value));
    lru.set("a", 1);
    lru.set("a", 2);
    expect(lru.get("a")).toBe(2);
    expect(evicted).toEqual([]);
  });
});
