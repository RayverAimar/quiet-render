import { expect, test } from "vitest";
import { pickReplacement } from "./focusKeeper";

const button = (className: string) => ({ tagName: "BUTTON", className });

test("prefers the control built like the one that went away", () => {
  const download = button("ui-button ui-button--primary");
  const candidates = [button("ui-chip"), download];
  expect(pickReplacement(button("ui-button ui-button--primary"), candidates)).toBe(download);
});

test("otherwise takes the next control after the place it left", () => {
  const corner = button("corner");
  const download = button("download");
  const after = (candidate: { className: string }) => candidate === download;
  expect(pickReplacement(button("ui-chip fix"), [corner, download], after)).toBe(download);
});

test("takes the control before the gap when nothing follows it", () => {
  const corner = button("corner");
  const verdict = button("verdict");
  expect(pickReplacement(button("ui-chip fix"), [corner, verdict], () => false)).toBe(verdict);
});

test("finds nothing where nothing is left", () => {
  expect(pickReplacement(button("ui-chip"), [])).toBeUndefined();
});
