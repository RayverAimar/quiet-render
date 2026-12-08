import type { Paint } from "@quiet-render/render";
import { expect, test } from "vitest";
import { addStop, asPaintType, removeStop, setStopColor } from "./paint";

const solid: Paint = { type: "solid", color: "#112233" };
const linear = asPaintType(solid, "linear") as Extract<Paint, { type: "linear" }>;

test("a solid colour becomes a two-stop gradient that starts with it", () => {
  expect(linear).toEqual({
    type: "linear",
    angle: 135,
    stops: [
      { offset: 0, color: "#112233" },
      { offset: 1, color: "#1d6a64" },
    ],
  });
});

test("switching between gradients keeps the stops, and back to solid keeps the first colour", () => {
  const radial = asPaintType(linear, "radial");
  expect(radial).toEqual({ type: "radial", stops: linear.stops });
  expect(asPaintType(radial, "solid")).toEqual(solid);
  expect(asPaintType(solid, "solid")).toBe(solid);
});

test("stops stay evenly spread and in order as they are added and removed", () => {
  const three = addStop(linear);
  expect(three.stops.map((stop) => stop.offset)).toEqual([0, 0.5, 1]);
  const four = addStop(three);
  expect(four.stops.map((stop) => stop.offset)).toEqual([0, 0.333, 0.667, 1]);
  expect(addStop(four)).toBe(four);
  expect(removeStop(four, 0).stops.map((stop) => stop.offset)).toEqual([0, 0.5, 1]);
  expect(removeStop(linear, 0)).toBe(linear);
});

test("one stop's colour changes alone", () => {
  expect(setStopColor(linear, 1, "#ff0000").stops).toEqual([
    { offset: 0, color: "#112233" },
    { offset: 1, color: "#ff0000" },
  ]);
});
