import { defaultDesign, encodeForDesign } from "@quiet-render/render";
import { describe, expect, test } from "vitest";
import { uniformDesign } from "./uniform";

describe("uniformDesign", () => {
  const short = "https://a.pe";
  const long = `https://example.com/${"x".repeat(200)}`;

  test("every payload encodes at the version the longest one needs", () => {
    const design = uniformDesign([short, long], defaultDesign, "print");
    const versions = [short, long].map(
      (payload) => encodeForDesign(payload, design, "print").version,
    );
    expect(new Set(versions).size).toBe(1);
  });

  test("a payload too long for any code does not decide the grid", () => {
    const withTooLong = uniformDesign([short, "x".repeat(9000)], defaultDesign, "print");
    expect(withTooLong).toEqual(uniformDesign([short], defaultDesign, "print"));
  });
});
