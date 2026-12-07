import { encodeText } from "@quiet-render/encoder";
import { defaultDesign, encodeOptionsFor, layout, PRESETS } from "@quiet-render/render";
import { FONTS } from "@quiet-render/render/fonts";
import { expect, test } from "vitest";
import { svgFile } from "./svgFile";

const root = (svg: string) => svg.slice(0, svg.indexOf(">") + 1);

test("a print batch writes the printed size on the root, a screen batch the pixels", () => {
  const ir = layout(
    encodeText("https://example.com", encodeOptionsFor(defaultDesign, "print")),
    defaultDesign,
  );
  const request = { design: defaultDesign, widthPx: 472, widthMm: 40 } as const;
  expect(root(svgFile(ir, { ...request, purpose: "print" }, "qr-1"))).toContain(
    'width="40mm" height="40mm"',
  );
  expect(root(svgFile(ir, { ...request, purpose: "screen" }, "qr-1"))).toContain(
    'width="472" height="472"',
  );
});

test("a framed design keeps its aspect in millimetres", () => {
  const design = PRESETS["brand-accent"];
  const ir = layout(encodeText("https://example.com"), design, { fonts: FONTS });
  const svg = svgFile(ir, { design, purpose: "print", widthPx: 472, widthMm: 40 }, "qr-1");
  const height = Number(/height="([\d.]+)mm"/.exec(root(svg))?.[1]);
  expect(height).toBeCloseTo((40 * ir.viewBox.height) / ir.viewBox.width, 2);
});
