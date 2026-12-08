import { expect, test } from "vitest";
import { commit, createHistory, redo, undo } from "./history";

test("undo and redo walk the edits in order", () => {
  let history = createHistory("a");
  history = commit(history, "b", { at: 0 });
  history = commit(history, "c", { at: 1 });
  history = undo(history);
  expect(history.present).toBe("b");
  history = undo(history);
  expect(history.present).toBe("a");
  expect(undo(history)).toBe(history);
  history = redo(redo(history));
  expect(history.present).toBe("c");
  expect(redo(history)).toBe(history);
});

test("a new edit after an undo drops the redo branch", () => {
  let history = commit(createHistory("a"), "b", { at: 0 });
  history = commit(undo(history), "c", { at: 1 });
  expect(history.future).toEqual([]);
  expect(undo(history).present).toBe("a");
});

test("a drag of the same control undoes as one step", () => {
  let history = createHistory(0);
  for (let value = 1; value <= 5; value++) {
    history = commit(history, value, { key: "scale", at: value * 100 });
  }
  expect(history.present).toBe(5);
  expect(undo(history).present).toBe(0);
});

test("the same control after a pause, or another control, is a new step", () => {
  let history = commit(createHistory(0), 1, { key: "scale", at: 0 });
  history = commit(history, 2, { key: "scale", at: 5000 });
  history = commit(history, 3, { key: "quiet", at: 5001 });
  expect(history.past).toEqual([0, 1, 2]);
});

test("an undo ends the merge, so the next drag starts a step", () => {
  let history = commit(createHistory(0), 1, { key: "scale", at: 0 });
  history = commit(history, 2, { at: 10 });
  history = undo(history);
  history = commit(history, 9, { key: "scale", at: 20 });
  expect(undo(history).present).toBe(1);
});

test("an unchanged value is not an edit", () => {
  const history = createHistory("a");
  expect(commit(history, "a", { at: 0 })).toBe(history);
});

test("the history keeps the latest hundred steps", () => {
  let history = createHistory(0);
  for (let value = 1; value <= 150; value++) history = commit(history, value, { at: value });
  expect(history.past).toHaveLength(100);
  expect(history.past[0]).toBe(50);
});
