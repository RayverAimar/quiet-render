import { beforeAll, expect, test } from "vitest";
import { runCheck } from "../src/run";
import { facts, initZxingFromNodeModules, rasterize, symbol, utf8 } from "./helpers";

beforeAll(initZxingFromNodeModules);

test("the full check of a version 10 symbol takes under 1.5 s", async () => {
  const { qr, text } = symbol(10);
  const input = { image: rasterize(qr, { scale: 10 }), expected: utf8(text), pixelsPerModule: 10 };
  await runCheck({ ...input, facts: facts(qr), ladder: [] });
  const runs = 3;
  const start = performance.now();
  for (let i = 0; i < runs; i++) {
    const report = await runCheck({ ...input, facts: facts(qr) });
    expect(report.verdict.level).toBe("green");
  }
  const average = (performance.now() - start) / runs;
  console.info(`version 10 at 10 px/module (650 px): ${average.toFixed(0)} ms per full check`);
  expect(average).toBeLessThan(1500);
});
