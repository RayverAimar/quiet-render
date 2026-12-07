import { afterEach, expect, test, vi } from "vitest";
import { decodeZxing, initZxing, isZxingReady, ZxingNotReadyError } from "../src/decoder/zxing";
import { createImage } from "../src/image";
import { initZxingFromNodeModules, rasterize, symbol, utf8 } from "./helpers";

const badUrl = { wasmUrl: "file:///nonexistent/zxing_reader.wasm" };

function remoteFetches(): () => string[] {
  const spy = vi.spyOn(globalThis, "fetch");
  return () => spy.mock.calls.map(([url]) => String(url)).filter((url) => /^https?:/.test(url));
}

async function decodesSymbol(): Promise<void> {
  const { qr, text } = symbol(3);
  const [result] = await decodeZxing(rasterize(qr));
  expect(result?.bytes).toEqual(utf8(text));
  expect(result?.text).toBe(text);
}

afterEach(() => {
  vi.restoreAllMocks();
});

test("decoding before init throws instead of fetching the wasm from a CDN", async () => {
  expect(isZxingReady()).toBe(false);
  await expect(decodeZxing(createImage(4, 4))).rejects.toBeInstanceOf(ZxingNotReadyError);
});

test("a wasm URL that cannot load rejects, and a later init still works", async () => {
  await expect(initZxing(badUrl)).rejects.toThrow();
  expect(isZxingReady()).toBe(false);
  await initZxingFromNodeModules();
  expect(isZxingReady()).toBe(true);
  await decodesSymbol();
});

test("a failing init running beside a good one cannot purge the good module", async () => {
  const remote = remoteFetches();
  const [failed, loaded] = await Promise.allSettled([
    initZxing(badUrl),
    initZxingFromNodeModules(),
  ]);
  expect(failed.status).toBe("rejected");
  expect(loaded.status).toBe("fulfilled");
  expect(isZxingReady()).toBe(true);
  await decodesSymbol();
  expect(remote()).toEqual([]);
});

test("the last of overlapping inits wins, and a failed last one leaves zxing not ready", async () => {
  const remote = remoteFetches();
  const [loaded, failed] = await Promise.allSettled([
    initZxingFromNodeModules(),
    initZxing(badUrl),
  ]);
  expect(loaded.status).toBe("fulfilled");
  expect(failed.status).toBe("rejected");
  expect(isZxingReady()).toBe(false);
  await expect(decodeZxing(createImage(4, 4))).rejects.toBeInstanceOf(ZxingNotReadyError);
  expect(remote()).toEqual([]);
});
