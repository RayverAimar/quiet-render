import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { createThrottle } from "./throttle";

const INTERVAL = 80;

function deferred() {
  let resolve = () => {};
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe("createThrottle", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  test("runs the first job at once and only the latest of those that wait", async () => {
    const throttle = createThrottle(INTERVAL);
    const started: string[] = [];
    const job = (name: string) => () => {
      started.push(name);
      return Promise.resolve();
    };
    throttle.run(job("a"));
    throttle.run(job("b"));
    throttle.run(job("c"));
    expect(started).toEqual(["a"]);
    await vi.advanceTimersByTimeAsync(INTERVAL);
    expect(started).toEqual(["a", "c"]);
  });

  test("never starts a job while another is in flight", async () => {
    const throttle = createThrottle(INTERVAL);
    const slow = deferred();
    const started: string[] = [];
    throttle.run(() => {
      started.push("slow");
      return slow.promise;
    });
    throttle.run(async () => {
      started.push("next");
    });
    await vi.advanceTimersByTimeAsync(INTERVAL * 3);
    expect(started).toEqual(["slow"]);
    slow.resolve();
    await vi.advanceTimersByTimeAsync(0);
    expect(started).toEqual(["slow", "next"]);
  });

  test("dispose aborts the job in flight and drops the waiting one", async () => {
    const throttle = createThrottle(INTERVAL);
    let signal: AbortSignal | undefined;
    const started: string[] = [];
    throttle.run((given) => {
      signal = given;
      return new Promise(() => {});
    });
    throttle.run(async () => {
      started.push("waiting");
    });
    throttle.dispose();
    await vi.advanceTimersByTimeAsync(INTERVAL * 2);
    expect(signal?.aborted).toBe(true);
    expect(started).toEqual([]);
  });
});
