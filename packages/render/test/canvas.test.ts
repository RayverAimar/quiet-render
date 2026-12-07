import { encodeText } from "@quiet-render/encoder";
import { expect, test } from "vitest";
import { FONTS } from "../src/generated/fonts";
import {
  type CanvasContextLike,
  drawToCanvas,
  type GradientLike,
  layout,
  PRESETS,
} from "../src/index";

class RecordingContext implements CanvasContextLike<string, string> {
  readonly calls: string[] = [];
  fillStyle: unknown = "";

  save() {
    this.calls.push("save");
  }
  restore() {
    this.calls.push("restore");
  }
  scale(x: number, y: number) {
    this.calls.push(`scale ${x} ${y}`);
  }
  translate(x: number, y: number) {
    this.calls.push(`translate ${x} ${y}`);
  }
  createLinearGradient(x0: number, y0: number, x1: number, y1: number): GradientLike {
    return this.gradient(`linear ${[x0, y0, x1, y1].map((n) => n.toFixed(2)).join(" ")}`);
  }
  createRadialGradient(
    x0: number,
    y0: number,
    r0: number,
    x1: number,
    y1: number,
    r1: number,
  ): GradientLike {
    return this.gradient(`radial ${[x0, y0, r0, x1, y1, r1].map((n) => n.toFixed(2)).join(" ")}`);
  }
  fill(path: string) {
    this.calls.push(`fill ${String(this.fillStyle)} ${path.slice(0, 12)}`);
  }
  clip(path: string) {
    this.calls.push(`clip ${path.slice(0, 12)}`);
  }
  drawImage(image: string, dx: number, dy: number, dw: number, dh: number) {
    this.calls.push(`image ${image} ${[dx, dy, dw, dh].map((n) => n.toFixed(2)).join(" ")}`);
  }

  private gradient(name: string): GradientLike {
    const stops: string[] = [];
    return {
      addColorStop: (offset, color) => stops.push(`${offset}:${color}`),
      toString: () => `${name} [${stops.join(",")}]`,
    } as GradientLike;
  }
}

test("draws every item in order, in module units scaled to pixels", () => {
  const qr = encodeText("HELLO", { ecl: "H", mask: 0 });
  const design = {
    ...PRESETS.gradient,
    logo: {
      assetId: "brand",
      sizeRatio: 0.2,
      padding: 1,
      shape: "rounded" as const,
      clearModules: true,
    },
    frame: { ...PRESETS.gradient.frame, style: "border" as const },
  };
  const ctx = new RecordingContext();
  drawToCanvas(layout(qr, design, { fonts: FONTS, logoAspect: 2 }), ctx, {
    createPath: (d) => d,
    pixelsPerModule: 10,
    logos: { brand: "logo.png" },
  });
  expect(ctx.calls).toMatchInlineSnapshot(`
    [
      "save",
      "scale 10 10",
      "translate 5 5",
      "fill #ffffff M-5-5h31v31h",
      "fill linear 0.00 0.00 21.00 21.00 [0:#3b1d6e,1:#0b4f6c] M8.025 0.5a0",
      "fill linear 0.00 0.00 21.00 21.00 [0:#3b1d6e,1:#0b4f6c] M2 0h3a2 2 0",
      "fill linear 0.00 0.00 21.00 21.00 [0:#3b1d6e,1:#0b4f6c] M3.5 2a1.5 1",
      "save",
      "clip M9.45 8.4h2.",
      "image logo.png 8.40 9.45 4.20 2.10",
      "restore",
      "fill #000000 M-5-5h31v31h",
      "restore",
    ]
  `);
});

test("skips a logo it has no image for", () => {
  const qr = encodeText("HELLO");
  const design = {
    ...PRESETS.classic,
    logo: {
      assetId: "x",
      sizeRatio: 0.2,
      padding: 1,
      shape: "square" as const,
      clearModules: true,
    },
  };
  const ctx = new RecordingContext();
  drawToCanvas(layout(qr, design, { fonts: FONTS }), ctx, {
    createPath: (d) => d,
    pixelsPerModule: 1,
  });
  expect(ctx.calls.some((call) => call.startsWith("image") || call.startsWith("clip"))).toBe(false);
});

test("ignores logo ids that name Object.prototype members", () => {
  const qr = encodeText("HELLO");
  const design = {
    ...PRESETS.classic,
    logo: {
      assetId: "constructor",
      sizeRatio: 0.2,
      padding: 1,
      shape: "square" as const,
      clearModules: true,
    },
  };
  const ctx = new RecordingContext();
  drawToCanvas(layout(qr, design, { fonts: FONTS }), ctx, {
    createPath: (d) => d,
    pixelsPerModule: 1,
    logos: {},
  });
  expect(ctx.calls.some((call) => call.startsWith("image"))).toBe(false);
});

test.each([Number.NaN, 0, -2])("rejects %s pixels per module", (pixelsPerModule) => {
  const ir = layout(encodeText("HELLO"), PRESETS.classic, { fonts: FONTS });
  const ctx = new RecordingContext();
  expect(() => drawToCanvas(ir, ctx, { createPath: (d) => d, pixelsPerModule })).toThrow(
    RangeError,
  );
});
