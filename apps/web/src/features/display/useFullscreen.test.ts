import { describe, expect, it, vi } from "vitest";
import { holdFullscreen } from "./useFullscreen";

function fakeFullscreen() {
  const listeners = new Set<() => void>();
  let settle: () => void = () => undefined;
  const page = {
    requestFullscreen: vi.fn(
      () =>
        new Promise<void>((resolve) => {
          settle = () => {
            doc.fullscreenElement = page;
            for (const listener of listeners) listener();
            resolve();
          };
        }),
    ),
  } as unknown as Element;
  const doc = {
    fullscreenEnabled: true,
    fullscreenElement: null as Element | null,
    exitFullscreen: vi.fn(async () => {
      doc.fullscreenElement = null;
      for (const listener of listeners) listener();
    }),
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
  };
  const enter = async () => {
    settle();
    await Promise.resolve();
  };
  return {
    doc: doc as unknown as Document,
    page,
    listeners,
    enter,
    exitFullscreen: doc.exitFullscreen,
  };
}

describe("holdFullscreen", () => {
  it("calls onExit when the user leaves fullscreen", async () => {
    const fake = fakeFullscreen();
    const onExit = vi.fn();
    holdFullscreen(fake.doc, fake.page, onExit);
    await fake.enter();
    await fake.doc.exitFullscreen();
    expect(onExit).toHaveBeenCalledOnce();
  });

  it("leaves fullscreen and keeps no listener when released before the request settles", async () => {
    const fake = fakeFullscreen();
    const onExit = vi.fn();
    const release = holdFullscreen(fake.doc, fake.page, onExit);
    release();
    await fake.enter();
    expect(fake.exitFullscreen).toHaveBeenCalledOnce();
    expect(fake.doc.fullscreenElement).toBeNull();
    expect(fake.listeners.size).toBe(0);
    expect(onExit).not.toHaveBeenCalled();
  });

  it("leaves fullscreen on release without reporting an exit", async () => {
    const fake = fakeFullscreen();
    const onExit = vi.fn();
    const release = holdFullscreen(fake.doc, fake.page, onExit);
    await fake.enter();
    release();
    expect(fake.exitFullscreen).toHaveBeenCalledOnce();
    expect(onExit).not.toHaveBeenCalled();
  });
});
