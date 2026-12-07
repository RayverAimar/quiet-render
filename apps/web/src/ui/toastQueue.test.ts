import { describe, expect, it } from "vitest";
import { enqueue, leavePage, MAX_TOASTS } from "./toastQueue";

interface Entry {
  readonly id: number;
  readonly key?: string;
  readonly sticky?: boolean;
  readonly action?: string;
}

const ids = (list: readonly Entry[]) => list.map((entry) => entry.id);

describe("enqueue", () => {
  it("keeps only the newest toasts past the cap", () => {
    let list: readonly Entry[] = [];
    for (let id = 1; id <= MAX_TOASTS + 2; id++) list = enqueue(list, { id });
    expect(ids(list)).toEqual([3, 4]);
  });

  it("replaces a toast with the same key", () => {
    const list = enqueue(enqueue([{ id: 1, key: "saved" }], { id: 2 }), { id: 3, key: "saved" });
    expect(ids(list)).toEqual([2, 3]);
  });

  it("drops a plain toast before a sticky one", () => {
    const list = enqueue([{ id: 1, sticky: true }, { id: 2 }], { id: 3 });
    expect(ids(list)).toEqual([1, 3]);
  });

  it("keeps the new toast when every older one is sticky", () => {
    const list = enqueue(
      [
        { id: 1, sticky: true },
        { id: 2, sticky: true },
      ],
      { id: 3 },
    );
    expect(ids(list)).toEqual([1, 2, 3]);
  });
});

describe("leavePage", () => {
  it("drops toasts with an action unless they are sticky", () => {
    const list = leavePage([
      { id: 1, action: "view" },
      { id: 2 },
      { id: 3, action: "update", sticky: true },
    ]);
    expect(ids(list)).toEqual([2, 3]);
  });
});
