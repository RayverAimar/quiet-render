import { afterEach, expect, test } from "vitest";
import { createClient, type Endpoint, serve, WorkerCallError } from "./rpc";

const channels: MessageChannel[] = [];

function link(): { client: Endpoint; server: Endpoint } {
  const channel = new MessageChannel();
  channels.push(channel);
  return {
    client: channel.port1 as unknown as Endpoint,
    server: channel.port2 as unknown as Endpoint,
  };
}

afterEach(() => {
  for (const channel of channels.splice(0)) {
    channel.port1.close();
    channel.port2.close();
  }
});

test("a call resolves with the handler's result and reports progress", async () => {
  const { client, server } = link();
  serve<number, number, string>(server, async (value, { progress }) => {
    progress("half");
    return value * 2;
  });
  const seen: string[] = [];
  const result = await createClient<number, number, string>(() => client).call(21, {
    onProgress: (step) => seen.push(step),
  });
  expect(result).toBe(42);
  expect(seen).toEqual(["half"]);
});

test("a handler error rejects the call", async () => {
  const { client, server } = link();
  serve<number, number>(server, async () => {
    throw new RangeError("too big");
  });
  await expect(createClient<number, number>(() => client).call(1)).rejects.toEqual(
    new WorkerCallError("too big"),
  );
});

test("a call aborted before the worker starts it never runs", async () => {
  const { client, server } = link();
  const started: number[] = [];
  serve<number, number>(server, async (value) => {
    started.push(value);
    return value;
  });
  const calls = createClient<number, number>(() => client);
  const controller = new AbortController();
  const superseded = calls.call(1, { signal: controller.signal });
  controller.abort();
  await expect(superseded).rejects.toHaveProperty("name", "AbortError");
  await expect(calls.call(2)).resolves.toBe(2);
  expect(started).toEqual([2]);
});

test("aborting a running call aborts the handler's signal", async () => {
  const { client, server } = link();
  let aborted = false;
  let running: () => void = () => undefined;
  const isRunning = new Promise<void>((resolve) => {
    running = resolve;
  });
  serve<number, number>(server, (_, { signal }) => {
    running();
    return new Promise((_, reject) => {
      signal.addEventListener("abort", () => {
        aborted = true;
        reject(signal.reason);
      });
    });
  });
  const calls = createClient<number, number>(() => client);
  const controller = new AbortController();
  const call = calls.call(1, { signal: controller.signal });
  await isRunning;
  controller.abort();
  await expect(call).rejects.toHaveProperty("name", "AbortError");
  await expect.poll(() => aborted).toBe(true);
});

test("a crashed worker rejects its calls and the next call reconnects", async () => {
  const crashed: Endpoint = { postMessage: () => undefined, onmessage: null };
  const { client, server } = link();
  serve<number, number>(server, async (value) => value);
  const endpoints = [crashed, client];
  const calls = createClient<number, number>(() => endpoints.shift() as Endpoint);
  const lost = calls.call(1);
  crashed.onerror?.(undefined as never);
  await expect(lost).rejects.toEqual(new WorkerCallError("worker failed"));
  await expect(calls.call(2)).resolves.toBe(2);
});

test("the endpoint is opened on the first call only", async () => {
  const { client, server } = link();
  serve<number, number>(server, async (value) => value);
  let opened = 0;
  const calls = createClient<number, number>(() => {
    opened++;
    return client;
  });
  expect(opened).toBe(0);
  await calls.call(1);
  await calls.call(2);
  expect(opened).toBe(1);
});
