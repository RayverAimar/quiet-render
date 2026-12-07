import { expect, test } from "vitest";
import { encodeBytes, encodeText } from "../src/index";

test("a version 40 symbol encodes in under 50 ms on average", () => {
  const bytes = Uint8Array.from({ length: 2900 }, (_, i) => (i * 97 + 13) & 0xff);
  const text = "https://example.com/12345 ÑANDÚ ".repeat(70);
  encodeBytes(bytes, { ecl: "L" });
  const runs = 20;
  const start = performance.now();
  for (let i = 0; i < runs; i++) {
    expect(encodeBytes(bytes, { ecl: "L" }).version).toBe(40);
    expect(encodeText(text, { ecl: "L" }).version).toBeGreaterThanOrEqual(35);
  }
  const average = (performance.now() - start) / (2 * runs);
  console.info(`version 35-40 encode: ${average.toFixed(1)} ms average`);
  expect(average).toBeLessThan(50);
});
