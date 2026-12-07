import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { CSP_HEADER, CSP_META, headersFile } from "./csp.ts";

test("public/_headers carries the policy the build injects", () => {
  const file = readFileSync(new URL("./public/_headers", import.meta.url), "utf8");
  expect(file).toBe(headersFile());
});

test("the policy allows no third-party origin and no inline code", () => {
  for (const policy of [CSP_HEADER, CSP_META]) {
    expect(policy).not.toMatch(/https?:|\*|'unsafe-inline'|'unsafe-eval'/);
    expect(policy).toContain("script-src 'self' 'wasm-unsafe-eval'");
  }
  expect(CSP_META).not.toContain("frame-ancestors");
  expect(CSP_HEADER).toContain("frame-ancestors 'none'");
});
