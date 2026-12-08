import { describe, expect, it } from "vitest";
import { enqueue, leavePage } from "./toastQueue";

interface Entry {
  readonly id: number;
  readonly key?: string;
  readonly sticky?: boolean;
  readonly action?: string;
}

const ids = (list: readonly Entry[]) => list.map((entry) => entry.id);

describe("enqueue", () => {
  it("shows one toast at a time, the newest", () => {
    let list: readonly Entry[] = [];
    for (let id = 1; id <= 3; id++) list = enqueue(list, { id });
    expect(ids(list)).toEqual([3]);
  });

  it("replaces a sticky toast only with one of the same key", () => {
    const sticky: Entry = { id: 1, key: "update", sticky: true };
    expect(ids(enqueue([sticky, { id: 2 }], { id: 3 }))).toEqual([1, 3]);
    expect(ids(enqueue([sticky], { id: 4, key: "update", sticky: true }))).toEqual([4]);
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
