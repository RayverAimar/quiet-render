# @quiet-render/render

Design schema, layout, SVG/Canvas/raster output and logo budget for Quiet Render. DOM-free: runs
in browsers, workers and Node.

```ts
import { encodeText } from "@quiet-render/encoder";
import {
  encodeOptionsFor,
  layout,
  parseDesign,
  PRESETS,
  rasterize,
  toSvg,
} from "@quiet-render/render";

const design = PRESETS.dots;
const qr = encodeText("https://example.com", encodeOptionsFor(design, "print"));
const ir = layout(qr, design); // a frame caption also needs { fonts }, see below
const svg = toSvg(ir, { idPrefix: "qr", size: 512 });
const image = rasterize(ir, { pixelsPerModule: 8 }); // { data, width, height }, RGBA
```

## Design

A design is versioned JSON (`v: 1`) and never holds the content. `parseDesign(json)` migrates and
validates it and returns `{ ok: true, design }` or `{ ok: false, issues: [{ path, message }] }`;
missing fields take their defaults, unknown keys are dropped. `defaultDesign`, `PRESETS` and
`PRESET_IDS` (classic, high-contrast, rounded, dots, brand-accent, gradient, photocopy, print,
minimal-eyes, ticket) are ready-made designs.

| Field        | Values                                                                                                          |
| ------------ | --------------------------------------------------------------------------------------------------------------- |
| `ecl`        | `"auto"`, `L`, `M`, `Q`, `H`. `encodeOptionsFor` turns auto into H with a logo, else Q for print, M for screen. |
| `minVersion` | 1–40                                                                                                            |
| `mask`       | `"auto"` or 0–7                                                                                                 |
| `quietZone`  | 0–16 modules (default 4)                                                                                        |
| `modules`    | `shape`: square, rounded, dots, diamond, vertical, horizontal, connected; `scale` 0.7–1                         |
| `foreground` | paint: `solid`, `linear` (CSS angle) or `radial`, gradients with 2–4 stops; colours `#rrggbb`                   |
| `eyes`       | `frame`: square, rounded, circle, leaf, cut; `pupil`: square, rounded, circle, leaf, diamond; optional paints   |
| `background` | `solid` or `transparent`                                                                                        |
| `logo`       | `null` or `{ assetId, sizeRatio ≤ 0.4, padding, shape: square/rounded/circle, clearModules }`                   |
| `frame`      | `style`: none, border, rounded-border, banner-bottom, banner-top, ticket; `text` (≤ 32), `font`, colours        |

Without a logo, `encodeForDesign` lets auto drop to L when the content only fits there.

A new schema version adds a step to `MIGRATIONS` in `src/design/migrate.ts` (`migrations[n - 1]`
turns version n into n + 1).

## Layout and output

`layout(qr, design, { logoAspect?, fonts? })` returns the IR: a `viewBox` in module units (the symbol's
top-left module at 0,0) and ordered items: background, modules, eye frames, eye pupils, logo, frame,
frame text. Each fill is one nonzero path (`M h v l q a z` only) with a paint whose gradient
coordinates are absolute. Square and connected modules are traced into merged outlines; frame text
is glyph outlines from Bricolage Grotesque, Newsreader and DM Mono (SIL OFL), so no font file loads
at run time.

The glyph data is about 180 kB and lives in its own entry, `@quiet-render/render/fonts` (`FONTS`),
so an app can load it on demand. `captionFont(design)` returns the font a design's caption needs,
or `undefined` when it draws none; pass that font in `fonts` or `layout` throws `MissingFontError`.
`missingGlyphs(text, font)` lists the characters a font lacks, which the caption draws as "?".

- `toSvg(ir, { idPrefix, size?, logos? })`: deterministic markup, shared gradients in `<defs>`,
  logos only as base64 `data:image/...` URIs in `<image>`. Colours and path data are checked
  before they reach markup, so a hand-built IR cannot inject elements.
- `drawToCanvas(ir, ctx, { createPath, pixelsPerModule, logos? })`: any 2D context; `createPath`
  is usually `(d) => new Path2D(d)`.
- `rasterize(ir, { pixelsPerModule, logoBitmap? })`: exact-area anti-aliased scanline rasterizer
  with gradients and bilinear logo compositing, for scan checks without a canvas. Images above
  `MAX_RASTER_PIXELS` (4096 × 4096) are refused.

`logos` are looked up by own keys only. `pixelsPerModule`, `size` and `logoAspect` must be finite
and above 0; anything else throws a `RangeError`.

Function patterns keep their geometry whatever the style: eyes are drawn by kind, pupils give way
along the diagonals (scanners check the 1:1:3:1:1 ratio there too), alignment patterns are drawn
full size and merged, timing/format/version modules never shrink below 0.85, and frames are whole
modules so the symbol stays on the pixel grid and never paint inside the quiet zone.

## Logo budget

A logo covers every module whose cell overlaps its padded shape.

- `logoBudget(qr, logo, safety = 0.5)`: per block, damaged codewords against
  `floor(floor((ecCodewords - p) / 2) * safety)`, where p is the misdecode protection of ISO/IEC
  18004 Table 9 (versions 1–3 at low levels); `functionCovered` (any function pattern other than
  alignment) makes it fail, `alignmentCovered` is reported as a risk only. The decode check has
  the final word.
- `maxLogoRatio(qr, logo, safety)`: the largest `sizeRatio` (0.001 steps) that fits, within
  `MIN_LOGO_RATIO`–`MAX_LOGO_RATIO`; 0 when not even `MIN_LOGO_RATIO` fits.
- `logoUsage(qr, logo)`: the worst block's damaged codewords over its allowance (1 is exactly at
  budget; a block allowed none counts double per covered codeword).
- `quietLogoRatio(qr, logo, threshold)`: the largest `sizeRatio` (0.001 steps) up to
  `logo.sizeRatio` whose budget is ok and whose usage stays below `threshold`; 0 when none does.
- `makeRoomForLogo({ content, ratio, design, safety? })`: the smallest version, strongest level
  first, whose budget allows the ratio; returns `{ encodeOptions, qr, budget }` or `undefined`.
  `ratio` must lie within `MIN_LOGO_RATIO`–`MAX_LOGO_RATIO` and `safety` within 0–1.

## Fonts

`pnpm --filter @quiet-render/render fonts` regenerates `src/generated/fonts.ts` from the
`@fontsource` WOFF files: outlines, advances and GPOS class kerning for Latin, Spanish and common
punctuation.

## Tests

Decode tests run zxing-wasm with its wasm read from `node_modules`, so they stay offline.
