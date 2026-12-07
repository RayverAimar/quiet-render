import { describe, expect, test } from "vitest";
import type { Ir, IrItem, IrPaint, RgbaImage } from "../src/index";
import { MAX_RASTER_PIXELS, rasterize } from "../src/index";

const BLACK: IrPaint = { type: "solid", color: "#000000" };
const WHITE: IrPaint = { type: "solid", color: "#ffffff" };

function render(items: IrItem[], size = 10, pixelsPerModule = 1, logoBitmap?: RgbaImage) {
  const ir: Ir = { viewBox: { x: 0, y: 0, width: size, height: size }, size, items };
  return rasterize(ir, logoBitmap ? { pixelsPerModule, logoBitmap } : { pixelsPerModule });
}

const fill = (d: string, paint: IrPaint = BLACK): IrItem => ({ kind: "modules", d, paint });
const alpha = (image: RgbaImage, x: number, y: number) =>
  (image.data[(y * image.width + x) * 4 + 3] as number) / 255;
const rgba = (image: RgbaImage, x: number, y: number) => [
  ...image.data.subarray((y * image.width + x) * 4, (y * image.width + x) * 4 + 4),
];
const totalAlpha = (image: RgbaImage) => {
  let sum = 0;
  for (let p = 3; p < image.data.length; p += 4) sum += (image.data[p] as number) / 255;
  return sum;
};

describe("rasterize", () => {
  test("a pixel-aligned square covers exactly its pixels", () => {
    const image = render([fill("M2 3h4v2h-4z")]);
    expect(image.width).toBe(10);
    for (let y = 0; y < 10; y++) {
      for (let x = 0; x < 10; x++) {
        expect(alpha(image, x, y)).toBe(x >= 2 && x < 6 && y >= 3 && y < 5 ? 1 : 0);
      }
    }
  });

  test("edges through the middle of a pixel are half covered", () => {
    const image = render([fill("M2.5 2.5h3v3h-3z")]);
    expect(alpha(image, 2, 3)).toBeCloseTo(0.5, 2);
    expect(alpha(image, 3, 2)).toBeCloseTo(0.5, 2);
    expect(alpha(image, 2, 2)).toBeCloseTo(0.25, 2);
    expect(alpha(image, 3, 3)).toBe(1);
    expect(totalAlpha(image)).toBeCloseTo(9, 1);
  });

  test("a diagonal edge covers the exact triangle area", () => {
    const image = render([fill("M0 0h4l-4 4z")]);
    expect(totalAlpha(image)).toBeCloseTo(8, 1);
    expect(alpha(image, 1, 1)).toBe(1);
    expect(alpha(image, 1, 2)).toBeCloseTo(0.5, 2);
  });

  test("a circle's coverage matches its area", () => {
    const image = render([fill("M10 20a10 10 0 0 1 20 0a10 10 0 0 1 -20 0z")], 40);
    expect(Math.abs(totalAlpha(image) - Math.PI * 100)).toBeLessThan(1);
    expect(alpha(image, 20, 20)).toBe(1);
    expect(alpha(image, 1, 1)).toBe(0);
  });

  test("quadratic curves flatten to their area", () => {
    // A parabolic segment encloses 2/3 of the triangle formed with its control point.
    const image = render([fill("M0 20q10-20 20 0z")], 20);
    expect(Math.abs(totalAlpha(image) - (2 / 3) * 20 * 10)).toBeLessThan(0.5);
  });

  test("reversed inner contours are holes under the nonzero rule", () => {
    const image = render([fill("M1 1h8v8h-8zM3 3v4h4v-4z")]);
    expect(alpha(image, 5, 5)).toBe(0);
    expect(alpha(image, 1, 1)).toBe(1);
    expect(totalAlpha(image)).toBeCloseTo(64 - 16, 3);
  });

  test("overlapping same-direction shapes stay opaque, not doubled", () => {
    const image = render([fill("M1 1h4v4h-4zM3 3h4v4h-4z")]);
    expect(alpha(image, 3, 3)).toBe(1);
    expect(totalAlpha(image)).toBeCloseTo(28, 3);
  });

  test("geometry outside the image is clipped", () => {
    const image = render([fill("M-5 -5h10v20h-10z")]);
    expect(alpha(image, 0, 0)).toBe(1);
    expect(alpha(image, 4, 9)).toBe(1);
    expect(alpha(image, 5, 0)).toBe(0);
    expect(totalAlpha(image)).toBeCloseTo(50, 3);
  });

  test("scales by pixels per module and honours a negative viewBox origin", () => {
    const ir: Ir = {
      viewBox: { x: -1, y: -1, width: 3, height: 3 },
      size: 1,
      items: [fill("M0 0h1v1h-1z")],
    };
    const image = rasterize(ir, { pixelsPerModule: 4 });
    expect(image.width).toBe(12);
    expect(alpha(image, 4, 4)).toBe(1);
    expect(alpha(image, 7, 7)).toBe(1);
    expect(alpha(image, 8, 8)).toBe(0);
    expect(alpha(image, 3, 3)).toBe(0);
  });

  test("leaves uncovered pixels transparent and blends partial coverage over what is below", () => {
    const image = render([
      { kind: "background", d: "M0 0h5v10h-5z", paint: WHITE },
      fill("M2.5 0h5v10h-5z"),
    ]);
    expect(rgba(image, 2, 0)).toEqual([128, 128, 128, 255]);
    expect(rgba(image, 6, 0)).toEqual([0, 0, 0, 255]);
    expect(rgba(image, 7, 0)).toEqual([0, 0, 0, 128]);
    expect(rgba(image, 8, 0)).toEqual([0, 0, 0, 0]);
  });

  test("linear gradients run from their start to their end colour", () => {
    const paint: IrPaint = {
      type: "linear",
      x1: 0,
      y1: 0,
      x2: 100,
      y2: 0,
      stops: [
        { offset: 0, color: "#ff0000" },
        { offset: 1, color: "#0000ff" },
      ],
    };
    const image = render([fill("M0 0h100v1h-100z", paint)], 100);
    expect(rgba(image, 0, 0)).toEqual([254, 0, 1, 255]);
    expect(rgba(image, 49, 0)).toEqual([129, 0, 126, 255]);
    expect(rgba(image, 99, 0)).toEqual([1, 0, 254, 255]);
  });

  test("radial gradients clamp to their last stop beyond the radius", () => {
    const paint: IrPaint = {
      type: "radial",
      cx: 0,
      cy: 0,
      r: 5,
      stops: [
        { offset: 0, color: "#ffffff" },
        { offset: 0.5, color: "#00ff00" },
        { offset: 1, color: "#000000" },
      ],
    };
    const image = render([fill("M0 0h10v10h-10z", paint)]);
    expect(rgba(image, 9, 9)).toEqual([0, 0, 0, 255]);
    expect(rgba(image, 2, 0)[1]).toBeGreaterThan(240);
    expect(rgba(image, 0, 0)).toEqual([183, 255, 183, 255]);
  });

  test("composites a logo bitmap inside its clip", () => {
    const logo: RgbaImage = {
      data: new Uint8ClampedArray([255, 0, 0, 255, 0, 0, 255, 255, 0, 255, 0, 255, 0, 0, 0, 0]),
      width: 2,
      height: 2,
    };
    const image = render(
      [
        { kind: "background", d: "M0 0h8v8h-8z", paint: WHITE },
        {
          kind: "logo",
          assetId: "l",
          box: { x: 0, y: 0, width: 8, height: 8 },
          clip: "M0 0h8v4h-8z",
        },
      ],
      8,
      1,
      logo,
    );
    expect(rgba(image, 0, 0)).toEqual([255, 0, 0, 255]);
    expect(rgba(image, 7, 0)).toEqual([0, 0, 255, 255]);
    expect(rgba(image, 0, 7)).toEqual([255, 255, 255, 255]);
    expect(rgba(image, 7, 7)).toEqual([255, 255, 255, 255]);
  });

  test("a transparent logo pixel shows what is below", () => {
    const logo: RgbaImage = { data: new Uint8ClampedArray([0, 0, 0, 0]), width: 1, height: 1 };
    const image = render(
      [
        fill("M0 0h4v4h-4z"),
        {
          kind: "logo",
          assetId: "l",
          box: { x: 0, y: 0, width: 4, height: 4 },
          clip: "M0 0h4v4h-4z",
        },
      ],
      4,
      1,
      logo,
    );
    expect(rgba(image, 1, 1)).toEqual([0, 0, 0, 255]);
  });

  test.each([Number.NaN, 0, -1, Number.POSITIVE_INFINITY])(
    "rejects %s pixels per module",
    (ppm) => {
      expect(() => render([fill("M0 0h1v1h-1z")], 10, ppm)).toThrow(RangeError);
    },
  );

  test("refuses images above the pixel cap before allocating them", () => {
    const side = Math.ceil(Math.sqrt(MAX_RASTER_PIXELS)) + 1;
    expect(() => render([fill("M0 0h1v1h-1z")], side, 1)).toThrow(RangeError);
  });

  test.each([
    ["empty", { data: new Uint8ClampedArray(0), width: 0, height: 0 }],
    ["short data", { data: new Uint8ClampedArray(4), width: 2, height: 2 }],
    ["fractional size", { data: new Uint8ClampedArray(8), width: 1.5, height: 1 }],
  ])("rejects a malformed logo bitmap (%s)", (_, bitmap) => {
    expect(() => render([], 10, 1, bitmap)).toThrow(RangeError);
  });
});
