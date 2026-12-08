import { defaultDesign } from "@quiet-render/render";
import { describe, expect, test } from "vitest";
import type { QrView } from "../../../engine/useQr";
import { matchPeek } from "./peek";

const target = { ...defaultDesign, quietZone: 6 };
const real = { design: defaultDesign, ready: true };
const view = (status: QrView["status"], svg?: string): QrView => ({
  status,
  svg,
  info: undefined,
});

describe("matchPeek", () => {
  test("draws the render of the design under the pointer once it is finished", () => {
    expect(matchPeek(target, view("ready", "<svg/>"), real)).toEqual({
      design: target,
      svg: "<svg/>",
    });
  });

  test("never draws a render still on its way, which would show the previous option", () => {
    expect(matchPeek(target, view("rendering", "<svg>previous</svg>"), real)).toBeUndefined();
  });

  test("draws nothing without a target or for content too long to render", () => {
    expect(matchPeek(undefined, view("ready", "<svg/>"), real)).toBeUndefined();
    expect(matchPeek(target, view("too_long"), real)).toBeUndefined();
  });

  test("keeps a clicked option on the stage until its own render lands, then steps aside", () => {
    const clicked = { ...target };
    expect(matchPeek(target, view("ready", "<svg/>"), { design: clicked, ready: false })).toEqual({
      design: target,
      svg: "<svg/>",
    });
    expect(matchPeek(target, view("ready", "<svg/>"), { design: clicked, ready: true })).toBe(
      undefined,
    );
  });
});
