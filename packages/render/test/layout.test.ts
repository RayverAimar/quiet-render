import { encodeText, ModuleKind } from "@quiet-render/encoder";
import { describe, expect, test } from "vitest";
import { FONTS } from "../src/generated/fonts";
import {
  captionFont,
  type Design,
  defaultDesign,
  FRAME_STYLES,
  type IrItem,
  layout,
  MIN_MODULE_SCALE,
  MissingFontError,
  MODULE_SHAPES,
  rasterize,
} from "../src/index";
import { FUNCTION_MIN_SCALE } from "../src/layout/modules";

const v1 = encodeText("HI", { ecl: "L", mask: 0 });
const v40 = encodeText("HI", { ecl: "L", minVersion: 40, mask: 0 });

const only = (ir: ReturnType<typeof layout>, kind: IrItem["kind"]) => ({
  ...ir,
  items: ir.items.filter((item) => item.kind === kind),
});

describe("frames", () => {
  const styles = FRAME_STYLES.filter((style) => style !== "none");
  test.each(
    styles.flatMap((style) =>
      [v1, v40].flatMap((qr) => [0, 1, 2, 3, 4].map((q) => [style, qr.version, q, qr] as const)),
    ),
  )(
    "%s at version %i with quiet zone %i never paints the symbol or its quiet zone",
    (style, _, q, qr) => {
      const design: Design = {
        ...defaultDesign,
        quietZone: q,
        frame: { ...defaultDesign.frame, style },
      };
      const ir = layout(qr, design, { fonts: FONTS });
      const ppm = 2;
      const image = rasterize(only(ir, "frame"), { pixelsPerModule: ppm });
      const from = (-q - ir.viewBox.x) * ppm;
      const top = (-q - ir.viewBox.y) * ppm;
      const side = (qr.size + 2 * q) * ppm;
      let painted = 0;
      for (let y = top; y < top + side; y++) {
        for (let x = from; x < from + side; x++) {
          if ((image.data[(y * image.width + x) * 4 + 3] as number) > 0) painted++;
        }
      }
      expect(painted).toBe(0);
    },
  );
});

describe("modules", () => {
  test.each(MODULE_SHAPES)("%s keeps timing modules at their minimum scale", (shape) => {
    const ppm = 20;
    const design: Design = { ...defaultDesign, modules: { shape, scale: MIN_MODULE_SCALE } };
    const ir = only(layout(v1, design, { fonts: FONTS }), "modules");
    expect(v1.kinds[6 * v1.size + 8]).toBe(ModuleKind.Timing);
    expect(v1.modules[6 * v1.size + 8]).toBe(1);
    const image = rasterize(ir, { pixelsPerModule: ppm });
    const at = (v: number, origin: number) => Math.round((v - origin) * ppm);
    let columns = 0;
    for (let x = at(7.5, ir.viewBox.x); x < at(9.5, ir.viewBox.x); x++) {
      let inked = false;
      for (let y = at(6, ir.viewBox.y); y < at(7, ir.viewBox.y); y++) {
        if ((image.data[(y * image.width + x) * 4 + 3] as number) > 0) inked = true;
      }
      if (inked) columns++;
    }
    expect(columns / ppm).toBeGreaterThanOrEqual(FUNCTION_MIN_SCALE);
  });
});

test.each([0, -1, Number.NaN])("layout rejects a logo aspect of %s", (logoAspect) => {
  expect(() => layout(v1, defaultDesign, { logoAspect })).toThrow(RangeError);
});

describe("frame caption fonts", () => {
  const captioned: Design = {
    ...defaultDesign,
    frame: { ...defaultDesign.frame, style: "banner-bottom", text: "Mesa 12", font: "dm-mono" },
  };

  test("captionFont names the font only when a caption is drawn", () => {
    expect(captionFont(captioned)).toBe("dm-mono");
    expect(captionFont({ ...captioned, frame: { ...captioned.frame, text: "" } })).toBeUndefined();
    expect(
      captionFont({ ...captioned, frame: { ...captioned.frame, style: "border" } }),
    ).toBeUndefined();
    expect(captionFont(defaultDesign)).toBeUndefined();
  });

  test("layout draws the caption with the glyphs it is given", () => {
    const ir = layout(v1, captioned, { fonts: { "dm-mono": FONTS["dm-mono"] } });
    expect(ir.items.some((item) => item.kind === "frame-text")).toBe(true);
  });

  test("layout refuses a caption without its glyphs", () => {
    expect(() => layout(v1, captioned)).toThrow(MissingFontError);
    expect(() => layout(v1, captioned, { fonts: { newsreader: FONTS.newsreader } })).toThrow(
      MissingFontError,
    );
  });
});
