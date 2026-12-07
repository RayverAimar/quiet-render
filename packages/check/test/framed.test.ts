import { encodeText } from "@quiet-render/encoder";
import {
  type Design,
  defaultDesign,
  encodeOptionsFor,
  type FrameStyle,
  layout,
  rasterize,
} from "@quiet-render/render";
import { FONTS } from "@quiet-render/render/fonts";
import { beforeAll, describe, expect, test } from "vitest";
import { readBarcodes } from "zxing-wasm/reader";
import { parseHex } from "../src/color";
import { decodeZxing } from "../src/decoder/zxing";
import { flattenAlpha, type RgbaImage, WHITE } from "../src/image";
import { runCheck } from "../src/run";
import { facts, initZxingFromNodeModules, utf8 } from "./helpers";

beforeAll(initZxingFromNodeModules);

const TEXT = "https://quiet-render.example/carta?mesa=12";

function framed(style: FrameStyle, ink: string, frame: string): Design {
  return {
    ...defaultDesign,
    foreground: { type: "solid", color: ink },
    frame: { ...defaultDesign.frame, style, color: frame, text: "Scan me", textColor: "#ffffff" },
  };
}

function draw(design: Design, pixelsPerModule: (viewBoxWidth: number) => number) {
  const qr = encodeText(TEXT, encodeOptionsFor(design, "screen"));
  const ir = layout(qr, design, { fonts: FONTS });
  const ppm = pixelsPerModule(ir.viewBox.width);
  const image = flattenAlpha(rasterize(ir, { pixelsPerModule: ppm }), WHITE);
  return { qr, image, ppm };
}

async function zxingAlone(image: RgbaImage): Promise<boolean> {
  const results = await readBarcodes(
    { ...image, colorSpace: "srgb" },
    { formats: ["QRCode"], tryHarder: true, tryInvert: true, tryDownscale: true },
  );
  return results.some((r) => r.isValid);
}

describe("grey modules inside a dark rounded frame", () => {
  test.each([
    ["banner-bottom", "#3f3f3f", "#000000"],
    ["banner-top", "#555555", "#111827"],
    ["rounded-border", "#0f5c4c", "#000000"],
  ] as const)("%s with %s modules decode at 8 px per module", async (style, ink, frame) => {
    const { image } = draw(framed(style, ink, frame), () => 8);
    // The case only reproduces while zxing's 8 px binarizer blocks sit on the module grid.
    expect(await zxingAlone(image)).toBe(false);
    const [decoded] = await decodeZxing(image);
    expect(decoded?.bytes).toEqual(utf8(TEXT));
  });

  test("the live check and the 1024 px export both decode it", async () => {
    const design = framed("banner-bottom", "#3f3f3f", "#000000");
    for (const scale of [() => 8, (width: number) => 1024 / width]) {
      const { qr, image, ppm } = draw(design, scale);
      const report = await runCheck({
        image,
        expected: utf8(TEXT),
        pixelsPerModule: ppm,
        facts: facts(qr, { foreground: [parseHex("#3f3f3f")] }),
        ladder: [],
      });
      expect(report.clean).toBe("exact");
      expect(report.verdict.level).not.toBe("red");
    }
  });
});
