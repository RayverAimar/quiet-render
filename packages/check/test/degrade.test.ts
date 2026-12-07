import { describe, expect, test } from "vitest";
import { gaussianBlur } from "../src/degrade/blur";
import { glare } from "../src/degrade/glare";
import { jpegQuantize } from "../src/degrade/jpeg";
import { motionBlur } from "../src/degrade/motion";
import { addNoise } from "../src/degrade/noise";
import { applySteps } from "../src/degrade/pipeline";
import { downscale } from "../src/degrade/resample";
import { grayscale, lowLight, reduceContrast } from "../src/degrade/tone";
import { warp } from "../src/degrade/warp";
import { createImage, flattenAlpha, type RgbaImage, WHITE } from "../src/image";
import { LAB_SUITE, ladderSteps } from "../src/lab";
import { rasterize, symbol } from "./helpers";

const grey = { r: 100, g: 100, b: 100 };
const flat = (): RgbaImage => createImage(37, 29, grey);
const pixel = (image: RgbaImage, x: number, y: number): number[] => {
  const p = (y * image.width + x) * 4;
  return [...image.data.subarray(p, p + 4)];
};
const mean = (image: RgbaImage): number => {
  let sum = 0;
  for (let p = 0; p < image.data.length; p += 4) sum += image.data[p] ?? 0;
  return sum / (image.width * image.height);
};

describe("each degradation", () => {
  test("flat images stay flat under blur and motion blur", () => {
    for (const out of [gaussianBlur(flat(), 1.5), motionBlur(flat(), 4, 30)]) {
      expect(new Set(Array.from(out.data))).toEqual(new Set([100, 255]));
    }
  });

  test("JPEG quantization moves a flat image only by its DC step and keeps it flat", () => {
    const out = jpegQuantize(flat(), 30);
    const values = new Set(Array.from(out.data).filter((_, i) => i % 4 !== 3));
    expect(values.size).toBe(1);
    expect(Math.abs((out.data[0] ?? 0) - 100)).toBeLessThanOrEqual(2);
  });

  test("JPEG quantization keeps more detail at higher quality", () => {
    const { qr } = symbol(3);
    const image = rasterize(qr, { scale: 3 });
    const error = (q: number): number => {
      const out = jpegQuantize(image, q);
      let sum = 0;
      for (let p = 0; p < out.data.length; p += 4)
        sum += Math.abs((out.data[p] ?? 0) - (image.data[p] ?? 0));
      return sum;
    };
    expect(error(90)).toBeLessThan(error(50));
    expect(error(50)).toBeLessThan(error(10));
  });

  test("area downscale keeps the mean and the requested size", () => {
    const { qr } = symbol(5);
    const image = rasterize(qr, { scale: 8 });
    const out = downscale(image, 3 / 8);
    expect(out.width).toBe(Math.round(image.width * (3 / 8)));
    expect(mean(out)).toBeCloseTo(mean(image), 0);
    expect(downscale(image, 1.5)).toBe(image);
  });

  test("blur softens an edge without moving its midpoint", () => {
    const image = createImage(20, 1, WHITE);
    for (let x = 0; x < 10; x++) image.data.fill(0, x * 4, x * 4 + 3);
    const out = gaussianBlur(image, 1);
    expect(pixel(out, 0, 0)[0]).toBe(0);
    expect(pixel(out, 19, 0)[0]).toBe(255);
    expect((pixel(out, 9, 0)[0] ?? 0) + (pixel(out, 10, 0)[0] ?? 0)).toBeCloseTo(255, -1);
  });

  test("tone curves", () => {
    expect(pixel(reduceContrast(createImage(1, 1, WHITE), 0.5), 0, 0)).toEqual([
      192, 192, 192, 255,
    ]);
    expect(pixel(lowLight(createImage(1, 1, WHITE), 2, 0.5), 0, 0)[0]).toBe(128);
    expect(pixel(grayscale(createImage(1, 1, { r: 255, g: 0, b: 0 })), 0, 0)[0]).toBe(76);
  });

  test("glare brightens toward its centre", () => {
    const out = glare(createImage(50, 50, grey), { x: 0.5, y: 0.5, radius: 0.2, strength: 0.8 });
    expect(pixel(out, 25, 25)[0]).toBeGreaterThan(220);
    expect(pixel(out, 0, 0)[0]).toBe(100);
  });

  test("a half turn mirrors the padded image through its centre", () => {
    const { qr } = symbol(2);
    const image = rasterize(qr, { scale: 3 });
    const padded = warp(image, 0, 0, WHITE);
    const turned = warp(image, 180, 0, WHITE);
    const { width, height } = turned;
    for (const [x, y] of [
      [0, 0],
      [20, 31],
      [40, 17],
      [width - 1, 5],
    ] as const) {
      expect(pixel(turned, x, y)).toEqual(pixel(padded, width - 1 - x, height - 1 - y));
    }
  });

  test("a zero warp only pads", () => {
    const { qr } = symbol(2);
    const image = rasterize(qr, { scale: 4 });
    const out = warp(image, 0, 0, WHITE);
    const margin = (out.width - image.width) / 2;
    expect(pixel(out, margin + 16, margin + 16)).toEqual(pixel(image, 16, 16));
    expect(pixel(out, 0, 0)).toEqual([255, 255, 255, 255]);
  });

  test("transparent pixels flatten to the backdrop", () => {
    const image = createImage(2, 1, WHITE);
    image.data.set([0, 0, 0, 0, 0, 0, 0, 128]);
    expect([...flattenAlpha(image).data]).toEqual([255, 255, 255, 255, 127, 127, 127, 255]);
  });
});

describe("determinism", () => {
  const { qr } = symbol(6);
  const start = { image: rasterize(qr, { scale: 6 }), pixelsPerModule: 6 };

  test.each(LAB_SUITE.map((c) => [c.id, c] as const))("%s gives the same pixels twice", (_, c) => {
    const a = applySteps(start, c.steps, c.seed, WHITE).image;
    const b = applySteps(start, c.steps, c.seed, WHITE).image;
    expect(a.width).toBe(b.width);
    expect(Buffer.from(a.data).equals(Buffer.from(b.data))).toBe(true);
  });

  test("the seed drives the noise", () => {
    const a = addNoise(start.image, 8, 1);
    expect(Buffer.from(a.data).equals(Buffer.from(addNoise(start.image, 8, 1).data))).toBe(true);
    expect(Buffer.from(a.data).equals(Buffer.from(addNoise(start.image, 8, 2).data))).toBe(false);
  });

  test("downscale steps land on the requested pixels per module", () => {
    const out = applySteps(start, ladderSteps(2.5), 1, WHITE);
    expect(out.pixelsPerModule).toBeCloseTo(2.5, 1);
  });

  test("suite ids are unique and every case starts by setting the resolution", () => {
    expect(new Set(LAB_SUITE.map((c) => c.id)).size).toBe(LAB_SUITE.length);
    for (const c of LAB_SUITE) expect(c.steps[0]?.op).toBe("downscale");
  });
});
