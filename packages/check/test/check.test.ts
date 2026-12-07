import { type ErrorCorrectionLevel, encodeBytes } from "@quiet-render/encoder";
import jsQR from "jsqr";
import { beforeAll, describe, expect, test } from "vitest";
import { parseHex } from "../src/color";
import { jsqrDecoder } from "../src/decoder/jsqr";
import type { Decoder } from "../src/decoder/types";
import { matchOf } from "../src/decoder/types";
import { decodeZxing } from "../src/decoder/zxing";
import { applySteps } from "../src/degrade/pipeline";
import { WHITE } from "../src/image";
import { LAB_SUITE, type LabCaseId } from "../src/lab";
import { type CheckProgress, runCheck } from "../src/run";
import { CheckInputError } from "../src/validate";
import { facts, initZxingFromNodeModules, rasterize, symbol, utf8 } from "./helpers";

beforeAll(initZxingFromNodeModules);

async function labFailures(
  version: number,
  raster: Parameters<typeof rasterize>[1] = {},
  ecl: ErrorCorrectionLevel = "M",
) {
  const { qr, text } = symbol(version, { ecl });
  const image = rasterize(qr, raster);
  const start = { image, pixelsPerModule: raster.scale ?? 8 };
  const failed: LabCaseId[] = [];
  for (const c of LAB_SUITE) {
    const out = applySteps(start, c.steps, c.seed, WHITE).image;
    if (matchOf(await decodeZxing(out), utf8(text)) !== "exact") failed.push(c.id);
  }
  return failed;
}

describe("lab suite", () => {
  test.each([
    [1, "L"],
    [1, "M"],
    [2, "Q"],
    [3, "H"],
    [4, "M"],
    [7, "Q"],
    [10, "L"],
    [10, "M"],
    [10, "H"],
    [25, "M"],
  ] as const)("black on white version %i-%s passes every case", async (version, ecl) => {
    expect(await labFailures(version, {}, ecl)).toEqual([]);
  });

  test.each(["#999999", "#bbbbbb"])("%s on white fails lighting cases", async (hex) => {
    const failed = await labFailures(10, { foreground: parseHex(hex) });
    const lighting = LAB_SUITE.filter((c) => c.category === "lighting").map((c) => c.id);
    expect(failed.filter((id) => lighting.some((l) => l === id)).length).toBeGreaterThan(0);
  });

  test("one pixel per module fails most of the suite", async () => {
    const failed = await labFailures(10, { scale: 1 });
    expect(failed.length).toBeGreaterThan(LAB_SUITE.length / 2);
  });
});

describe("runCheck", () => {
  test("black on white is green with a print estimate", async () => {
    const { qr, text } = symbol(10);
    const report = await runCheck({
      image: rasterize(qr),
      expected: utf8(text),
      pixelsPerModule: 8,
      facts: facts(qr, { printSideMm: 50 }),
    });
    expect(report.verdict).toEqual({
      level: "green",
      passed: LAB_SUITE.length,
      total: LAB_SUITE.length,
      findings: [],
      fixes: [],
    });
    expect(report.clean).toBe("exact");
    if (report.print.status !== "estimated") throw new Error("expected a print estimate");
    expect(report.print.estimate.limitedBy).toBe("camera");
    expect(report.print.estimate.minSideCm).toBeGreaterThan(2);
    expect(report.print.estimate.minSideCm).toBeLessThan(5);
  });

  test("a symbol of other bytes is red", async () => {
    const { qr } = symbol(4);
    const report = await runCheck({
      image: rasterize(qr),
      expected: utf8("https://example.com/other"),
      pixelsPerModule: 8,
      facts: facts(qr),
    });
    expect(report.verdict.level).toBe("red");
    expect(report.verdict.findings.map((f) => f.code)).toEqual(["decode_mismatch"]);
    expect(report.lab).toEqual([]);
    expect(report.verdict.passed).toBe(0);
  });

  test("an unreadable image is red and skips the lab", async () => {
    const { qr, text } = symbol(4);
    const report = await runCheck({
      image: rasterize(qr, { foreground: parseHex("#f4f4f4") }),
      expected: utf8(text),
      pixelsPerModule: 8,
      facts: facts(qr, { foreground: [parseHex("#f4f4f4")] }),
    });
    expect(report.clean).toBe("none");
    expect(report.verdict.level).toBe("red");
    expect(report.verdict.findings.map((f) => f.code)).toEqual([
      "decode_failed",
      "contrast_too_low",
    ]);
    expect(report.print).toEqual({ status: "skipped" });
  });

  test("raw bytes are compared exactly, not as text", async () => {
    const bytes = Uint8Array.from([0x00, 0xff, 0xc3, 0x28, 0x80, 0x0a]);
    const qr = encodeBytes(bytes, { ecl: "Q" });
    const report = await runCheck({
      image: rasterize(qr),
      expected: bytes,
      pixelsPerModule: 8,
      facts: facts(qr),
      ladder: [],
    });
    expect(report.clean).toBe("exact");
    expect(report.verdict.level).toBe("green");
  });

  test("light on dark decodes but warns about polarity", async () => {
    const { qr, text } = symbol(5);
    const inverted = { foreground: parseHex("#fff"), background: parseHex("#000") };
    const report = await runCheck({
      image: rasterize(qr, inverted),
      expected: utf8(text),
      pixelsPerModule: 8,
      facts: facts(qr, { foreground: [inverted.foreground], background: inverted.background }),
      ladder: [],
    });
    expect(report.clean).toBe("exact");
    expect(report.verdict.level).toBe("amber");
    expect(report.verdict.fixes.map((f) => f.code)).toContain("disable_inverted");
  });

  test("a transparent background is decoded over white", async () => {
    const { qr, text } = symbol(5);
    const report = await runCheck({
      image: rasterize(qr, { background: null }),
      expected: utf8(text),
      pixelsPerModule: 8,
      facts: facts(qr, { background: null }),
      ladder: [],
    });
    expect(report.clean).toBe("exact");
    expect(report.verdict.level).toBe("green");
    expect(report.verdict.findings.map((f) => f.code)).toEqual(["transparent_background"]);
  });

  test("low contrast is red with lab failures and contrast fixes", async () => {
    const { qr, text } = symbol(10);
    const fg = parseHex("#bbbbbb");
    const report = await runCheck({
      image: rasterize(qr, { foreground: fg }),
      expected: utf8(text),
      pixelsPerModule: 8,
      facts: facts(qr, { foreground: [fg] }),
    });
    expect(report.verdict.level).toBe("red");
    expect(report.verdict.passed).toBeLessThan(report.verdict.total);
    expect(report.verdict.fixes.map((f) => f.code)).toEqual(["increase_contrast", "set_ecl_h"]);
    expect(report.verdict.fixes[0]?.params).toEqual({ minRatio: 7 });
  });

  test("too few pixels per module turns amber", async () => {
    const { qr, text } = symbol(10);
    const report = await runCheck({
      image: rasterize(qr, { scale: 1 }),
      expected: utf8(text),
      pixelsPerModule: 1,
      facts: facts(qr),
    });
    expect(report.clean).toBe("exact");
    expect(report.verdict.level).toBe("amber");
    expect(report.verdict.passed).toBeLessThan(report.verdict.total / 2);
    expect(report.print).toEqual({ status: "skipped" });
  });

  test("progress arrives step by step and jsQR is advisory", async () => {
    const { qr, text } = symbol(6);
    const events: CheckProgress[] = [];
    const report = await runCheck(
      {
        image: rasterize(qr),
        expected: utf8(text),
        pixelsPerModule: 8,
        facts: facts(qr),
        ladder: [4, 2],
      },
      { advisory: jsqrDecoder(jsQR), onProgress: (p) => events.push(p) },
    );
    expect(events.map((e) => e.step.kind)).toEqual([
      "clean",
      ...LAB_SUITE.map(() => "lab"),
      "ladder",
      "ladder",
      "advisory",
    ]);
    expect(events.map((e) => e.completed)).toEqual(events.map((_, i) => i + 1));
    expect(new Set(events.map((e) => e.total))).toEqual(new Set([LAB_SUITE.length + 4]));
    expect(report.advisory).toEqual({ decoder: "jsqr", match: "exact" });
  });

  test("an aborted signal stops the run", async () => {
    const { qr, text } = symbol(10);
    const controller = new AbortController();
    let steps = 0;
    const run = runCheck(
      { image: rasterize(qr), expected: utf8(text), pixelsPerModule: 8, facts: facts(qr) },
      {
        signal: controller.signal,
        onProgress: () => {
          steps++;
          if (steps === 3) controller.abort();
        },
      },
    );
    await expect(run).rejects.toMatchObject({ name: "AbortError" });
    expect(steps).toBe(3);
  });

  test("an injected decoder is the only gate", async () => {
    const { qr, text } = symbol(3);
    const report = await runCheck(
      {
        image: rasterize(qr),
        expected: utf8(text),
        pixelsPerModule: 8,
        facts: facts(qr),
        ladder: [],
      },
      { decoder: async () => [] },
    );
    expect(report.verdict.findings.map((f) => f.code)).toEqual(["decode_failed"]);
  });

  test("the ladder stops at its first failing rung", async () => {
    const { qr, text } = symbol(5);
    const minWidth = (qr.size + 8) * 3;
    const decoder: Decoder = async (image) =>
      image.width >= minWidth ? [{ bytes: utf8(text), text }] : [];
    const events: CheckProgress[] = [];
    const report = await runCheck(
      {
        image: rasterize(qr),
        expected: utf8(text),
        pixelsPerModule: 8,
        facts: facts(qr),
        lab: false,
        ladder: [2, 6, 3, 2.5, 4],
      },
      { decoder, onProgress: (p) => events.push(p) },
    );
    expect(
      events.flatMap((e) => (e.step.kind === "ladder" ? [e.step.pixelsPerModule] : [])),
    ).toEqual([6, 4, 3, 2.5]);
    if (report.print.status !== "estimated") throw new Error("expected a print estimate");
    expect(report.print.estimate.minPixelsPerModule).toBe(3);
  });

  test("no rung decoding gives no print estimate", async () => {
    const { qr, text } = symbol(5);
    const image = rasterize(qr);
    const decoder: Decoder = async (target) =>
      target.width === image.width ? [{ bytes: utf8(text), text }] : [];
    const report = await runCheck(
      { image, expected: utf8(text), pixelsPerModule: 8, facts: facts(qr), lab: false },
      { decoder },
    );
    expect(report.print).toEqual({ status: "unknown" });
    expect(report.verdict.findings.map((f) => f.code)).toEqual(["print_size_unknown"]);
  });

  test("geometry cases pad an inverted design with its own background", async () => {
    const { qr, text } = symbol(5);
    const black = parseHex("#000");
    const image = rasterize(qr, { foreground: WHITE, background: black });
    const start = { image, pixelsPerModule: 8 };
    for (const c of LAB_SUITE) {
      const warpAt = c.steps.findIndex((step) => step.op === "warp");
      if (warpAt < 0) continue;
      const warped = applySteps(start, c.steps.slice(0, warpAt + 1), c.seed, black).image;
      expect([...warped.data.subarray(0, 4)], c.id).toEqual([0, 0, 0, 255]);
      const out = applySteps(start, c.steps, c.seed, black).image;
      expect(matchOf(await decodeZxing(out), utf8(text)), c.id).toBe("exact");
    }
  });

  test.each([
    [
      "a buffer shorter than its size",
      { data: new Uint8ClampedArray(16), width: 2000, height: 2000 },
      8,
      25,
    ],
    ["a fractional width", { data: new Uint8ClampedArray(4), width: 0.5, height: 2 }, 8, 25],
    ["zero pixels per module", { data: new Uint8ClampedArray(16), width: 2, height: 2 }, 0, 25],
    [
      "NaN pixels per module",
      { data: new Uint8ClampedArray(16), width: 2, height: 2 },
      Number.NaN,
      25,
    ],
    ["no modules", { data: new Uint8ClampedArray(16), width: 2, height: 2 }, 8, 0],
  ])("%s is rejected", async (_, image, pixelsPerModule, totalModules) => {
    const { qr } = symbol(1);
    const input = {
      image,
      expected: utf8(""),
      pixelsPerModule,
      facts: facts(qr, { totalModules }),
    };
    await expect(runCheck(input)).rejects.toBeInstanceOf(CheckInputError);
  });

  test("decodeZxing rejects a buffer that does not match its size", async () => {
    const image = { data: new Uint8ClampedArray(16), width: 2000, height: 2000 };
    await expect(decodeZxing(image)).rejects.toBeInstanceOf(CheckInputError);
  });
});
