import { encodeText } from "@quiet-render/encoder";
import { describe, expect, test } from "vitest";
import { FONTS } from "../src/generated/fonts";
import { type Design, defaultDesign, layout, PRESETS, toSvg } from "../src/index";

const qr = encodeText("HELLO", { ecl: "Q", mask: 2 });
const PNG =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";

const withLogo: Design = {
  ...PRESETS.gradient,
  modules: { shape: "dots", scale: 0.9 },
  logo: { assetId: "brand", sizeRatio: 0.2, padding: 1, shape: "circle", clearModules: true },
};

describe("toSvg", () => {
  test.each([
    ["classic", defaultDesign],
    ["gradient-logo", withLogo],
    ["ticket", PRESETS.ticket],
  ] as const)("%s matches its golden file", async (name, design) => {
    const svg = toSvg(layout(qr, design, { fonts: FONTS }), {
      idPrefix: "qr",
      size: 256,
      logos: { brand: PNG },
    });
    await expect(svg).toMatchFileSnapshot(`./fixtures/${name}.svg`);
  });

  test("is deterministic", () => {
    const ir = layout(qr, withLogo, { fonts: FONTS });
    expect(toSvg(ir, { idPrefix: "a", logos: { brand: PNG } })).toBe(
      toSvg(layout(qr, withLogo, { fonts: FONTS }), { idPrefix: "a", logos: { brand: PNG } }),
    );
  });

  test("shares one gradient between items with the same paint", () => {
    const svg = toSvg(layout(qr, withLogo, { fonts: FONTS }), { idPrefix: "a" });
    expect(svg.match(/<linearGradient/g)).toHaveLength(1);
    expect(svg.match(/url\(#a-paint0\)/g)).toHaveLength(3);
  });

  test("prefixes every id so two codes can share a page", () => {
    const svg = toSvg(layout(qr, withLogo, { fonts: FONTS }), {
      idPrefix: "menu-2",
      logos: { brand: PNG },
    });
    const ids = [...svg.matchAll(/id="([^"]+)"/g)].map((match) => match[1]);
    expect(ids).toEqual(["menu-2-paint0", "menu-2-clip0"]);
    for (const ref of svg.matchAll(/url\(#([^)]+)\)/g)) expect(ids).toContain(ref[1]);
  });

  test("embeds logos only as base64 image data URIs", () => {
    const ir = layout(qr, withLogo, { fonts: FONTS });
    expect(() =>
      toSvg(ir, { idPrefix: "a", logos: { brand: "https://example.com/logo.png" } }),
    ).toThrow(TypeError);
    expect(() =>
      toSvg(ir, { idPrefix: "a", logos: { brand: 'data:image/svg+xml;utf8,<svg onload="x()"/>' } }),
    ).toThrow(TypeError);
    expect(toSvg(ir, { idPrefix: "a" })).not.toContain("<image");
  });

  test("rejects an id prefix that could break out of an attribute", () => {
    expect(() =>
      toSvg(layout(qr, defaultDesign, { fonts: FONTS }), { idPrefix: '"><script>' }),
    ).toThrow(TypeError);
  });

  test("omits the background when it is transparent", () => {
    const svg = toSvg(
      layout(qr, { ...defaultDesign, background: { type: "transparent" } }, { fonts: FONTS }),
      {
        idPrefix: "a",
      },
    );
    expect(svg).not.toContain("#ffffff");
  });

  test("sizes the height from the viewBox", () => {
    const svg = toSvg(layout(qr, PRESETS["brand-accent"], { fonts: FONTS }), {
      idPrefix: "a",
      size: 300,
    });
    const [, width, height] = svg.match(/width="([\d.]+)" height="([\d.]+)"/) ?? [];
    expect(Number(width)).toBe(300);
    expect(Number(height)).toBeGreaterThan(300);
  });

  test("ignores logo ids that name Object.prototype members", () => {
    const logo = { assetId: "constructor", sizeRatio: 0.2, padding: 1, shape: "circle" } as const;
    const design: Design = { ...defaultDesign, logo: { ...logo, clearModules: true } };
    expect(toSvg(layout(qr, design, { fonts: FONTS }), { idPrefix: "a", logos: {} })).not.toContain(
      "<image",
    );
  });

  test("rejects colours and path data that could inject markup", () => {
    const injected = '#000"/><script>alert(1)</script><x a="';
    const design: Design = { ...defaultDesign, foreground: { type: "solid", color: injected } };
    expect(() => toSvg(layout(qr, design, { fonts: FONTS }), { idPrefix: "a" })).toThrow(TypeError);
    const ir = layout(qr, defaultDesign, { fonts: FONTS });
    const items = ir.items.map((item) =>
      item.kind === "modules" ? { ...item, d: `${item.d}"/><script/>` } : item,
    );
    expect(() => toSvg({ ...ir, items }, { idPrefix: "a" })).toThrow(TypeError);
  });

  test.each([Number.NaN, 0, -1, Number.POSITIVE_INFINITY])("rejects size %s", (size) => {
    expect(() =>
      toSvg(layout(qr, defaultDesign, { fonts: FONTS }), { idPrefix: "a", size }),
    ).toThrow(RangeError);
  });
});
