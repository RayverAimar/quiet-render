import { expect, test } from "vitest";
import { paletteOf } from "./palette";

function image(rows: readonly (readonly [number, number, number, number])[][]) {
  const height = rows.length;
  const width = rows[0]?.length ?? 0;
  return { data: new Uint8ClampedArray(rows.flat(2)), width, height };
}

const RED = [200, 20, 30, 255] as const;
const NAVY = [10, 20, 90, 255] as const;
const WHITE = [255, 255, 255, 255] as const;
const CLEAR = [0, 0, 0, 0] as const;

test("returns the dark colours, most common first", () => {
  const palette = paletteOf(
    image([
      [RED, RED, RED, WHITE],
      [NAVY, NAVY, WHITE, WHITE],
    ]),
  );
  expect(palette).toEqual(["#c8141e", "#0a145a"]);
});

test("transparent and near-white pixels are never suggested", () => {
  expect(paletteOf(image([[WHITE, CLEAR, [250, 250, 240, 255]]]))).toEqual([]);
});

test("close shades are one colour, averaged", () => {
  const palette = paletteOf(
    image([
      [
        [200, 20, 30, 255],
        [204, 24, 28, 255],
      ],
    ]),
  );
  expect(palette).toEqual(["#ca161d"]);
});
