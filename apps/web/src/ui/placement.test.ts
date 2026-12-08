import { expect, test } from "vitest";
import { type Box, place } from "./placement";

const PHONE: Box = { top: 56, right: 393, bottom: 852, left: 0 };

function anchor(left: number, top: number, size = 44): Box {
  return { top, right: left + size, bottom: top + size, left };
}

test("keeps the preferred side and end alignment when the box fits", () => {
  expect(place(anchor(300, 200), 208, 180, "bottom", PHONE)).toEqual({ side: "bottom", shift: 0 });
});

test("slides right when the end-aligned box would leave the left edge", () => {
  const { shift } = place(anchor(130, 200), 208, 180, "bottom", PHONE);
  expect(130 + 44 - 208 + shift).toBe(8);
});

test("slides left when the box would leave the right edge", () => {
  const { shift } = place(
    { top: 200, right: 420, bottom: 244, left: 376 },
    208,
    180,
    "bottom",
    PHONE,
  );
  expect(420 - 208 + shift + 208).toBe(393 - 8);
});

test("flips above when the bars at the bottom leave no room below", () => {
  const bounds = { ...PHONE, bottom: 852 - 56 - 61 };
  expect(place(anchor(300, 664), 208, 186, "bottom", bounds).side).toBe("top");
});

test("takes the roomier side when neither fits", () => {
  const short = { ...PHONE, top: 0, bottom: 300 };
  expect(place(anchor(300, 160), 208, 400, "bottom", short).side).toBe("top");
  expect(place(anchor(300, 100), 208, 400, "bottom", short).side).toBe("bottom");
});

test("a start-aligned box hangs from the anchor's left edge and slides back from the right", () => {
  expect(place(anchor(20, 200, 200), 240, 180, "bottom", PHONE, "start")).toEqual({
    side: "bottom",
    shift: 0,
  });
  const { shift } = place(anchor(300, 200), 240, 180, "bottom", PHONE, "start");
  expect(300 + shift + 240).toBe(393 - 8);
});
