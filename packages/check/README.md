# @quiet-render/check

Scan verification for Quiet Render: zxing-wasm decode of the exported image, seeded degradations,
static checks, a print-size estimate and a green/amber/red verdict with machine-readable codes. No
DOM; runs in browsers, Web Workers and Node. It reads RGBA images and plain numbers only, never
render types.

## Decoder

```ts
import wasmUrl from "zxing-wasm/reader/zxing_reader.wasm?url"; // self-hosted by the app's bundler
await initZxing({ wasmUrl }); // or { wasmBinary: ArrayBuffer }
const results = await decodeZxing(image); // [{ bytes, text }]
```

zxing-wasm's default `locateFile` points at a CDN. `initZxing` always overrides it (URL) or skips
it (binary), and `decodeZxing` throws `ZxingNotReadyError` before init instead of falling back to
the network. A failed init is purged so it can be retried. Init calls run one after another and
the last one decides: a failing call never purges a module another call loaded, and calling again
with the same source reuses the loaded module. In Node, pass `wasmBinary` read from
`node_modules` (see `test/helpers.ts`); Node's `fetch` cannot load `file:` URLs.

Pass condition: some decoded symbol's raw `bytes` equal the expected payload bytes exactly. zxing
runs with `tryInvert`, so light-on-dark codes pass the gate and are flagged by the static check.
`jsqrDecoder(jsQR)` wraps jsQR as a named advisory decoder (`{ name: "jsqr", decode }`, info
only); the app passes the function in, so jsqr stays out of this package's runtime dependencies.
Any `{ name, decode }` works as an advisory; its name is reported in `advisory_decode_failed`.

## runCheck

```ts
const report = await runCheck(
  { image, expected, pixelsPerModule, facts },
  { signal, onProgress, advisory: jsqrDecoder(jsQR) },
);
report.verdict; // { level, passed, total, findings: [{ code, severity, params }], fixes: [{ code, params }] }
report.print; // { status: "estimated", estimate } | { status: "unknown" } | { status: "skipped" }
report.advisory; // { decoder, match }, only when an advisory decoder was given
```

`Finding` and `Fix` are unions discriminated by `code`, so `params` is typed per code. Lab case ids
are the `LabCaseId` literal union. `print` is `skipped` when the ladder did not run (failed clean
decode, empty ladder or no rung at or below `pixelsPerModule`) and `unknown` when no rung decoded.

`runCheck` and `decodeZxing` throw `CheckInputError` (a `RangeError`) when the image size is not
positive integers or `data.length` is not `width × height × 4`, and `runCheck` also when
`pixelsPerModule` is not a finite number above 0. `runCheck` and `checkStatic` validate `facts`
before any work and throw `CheckInputError` for no foreground paint, a colour channel that is not
an integer 0–255, an unknown level, a `totalModules` or `printSideMm` that is not finite and above
0, or a quiet zone, module scale or logo number that is not finite and at least 0.

Order: clean decode, the lab suite, then the print ladder (largest rung first, stopping at the
first failure). A failed clean decode skips both. Each decode is one chunk: the run yields to the
event loop and checks `signal` before it, and `onProgress` reports every finished step. Images
with transparency are flattened over white first.

`facts` (`DesignFacts`): foreground paints (one colour or every gradient stop), eye paints,
background (`null` = transparent, judged on white), quiet zone, module scale, level, logo
`{ usage, sizeRatio, maxSizeRatio? }` (usage = worst block's damaged codewords over the render
budget), `totalModules` (symbol plus both quiet zones) and an optional `printSideMm`.

## Lab suite

`LAB_SUITE`, mild to harsh; each case downscales to its pixels per module first, then applies
fixed steps with a fixed seed (same seed, same pixels in a given JS engine: `Math.exp`, `Math.cos`
and friends may differ in the last bit between engines, so a borderline design can rarely get a
different verdict in another browser or on a server):

| id               | category    | steps                                                     |
| ---------------- | ----------- | --------------------------------------------------------- |
| `sharp_6ppm`     | resolution  | 6 px/module, blur 0.5                                     |
| `grayscale_jpeg` | compression | 6, grayscale, JPEG q70                                    |
| `tilt_small`     | geometry    | 6, rotate 6° + perspective 0.06, blur 0.6                 |
| `noise_jpeg`     | compression | 5, noise σ8, JPEG q60                                     |
| `contrast_low`   | lighting    | 5, contrast ×0.35, blur 0.8, noise σ10, JPEG q60          |
| `low_light`      | lighting    | 5, gamma 2 gain 0.4, noise σ12, JPEG q55                  |
| `glare`          | lighting    | 5, glare blob r 0.22 strength 0.8, blur 0.5               |
| `motion`         | optics      | 5, motion 3 px at 25°, noise σ3                           |
| `defocus`        | optics      | 5, blur 1.2, noise σ3                                     |
| `small_3ppm`     | resolution  | 3, blur 0.5, noise σ4, JPEG q75                           |
| `perspective`    | geometry    | 4, rotate 10° + perspective 0.07, blur 0.6, noise σ4      |
| `phone_dim`      | lighting    | 5, small tilt, low light, contrast ×0.6, blur, noise, q60 |
| `small_2ppm`     | resolution  | 2.2, blur 0.5, noise σ4, JPEG q70                         |
| `harsh`          | optics      | 3, tilt, motion, glare, low light, noise σ8, JPEG q50     |

Black on white passes every case for versions 1–25 at L–H. Perspective is capped near 0.07
because version 1 has no alignment pattern and zxing loses it beyond that. The suite and the
degradations are internal (`lab: false` skips the suite); the root export is `runCheck`, the zxing
setup, `jsqrDecoder`, `checkStatic`, `THRESHOLDS`, `PRINT_MODEL` and the input and result types.
The colour measures are exported too, so an app judges contrast exactly as the check does:
`relativeLuminance(rgb)` and `contrastRatio(a, b)` (WCAG 2), `parseHex("#rgb" | "#rrggbb")` and
`worstContrast({ foreground, eyes, background })` (the lowest paint-to-background ratio, the paint
it belongs to, and whether any paint is lighter than the background).

## Print size

`PRINT_MODEL` (in `src/print.ts`) holds every constant: phone at 250 mm, 66° horizontal field,
1280 px analysed, safety ×1.25, print floor 0.4 mm per module. That gives 3.94 camera pixels
per printed mm. The ladder (`PRINT_LADDER`, 6 → 1.4 px/module, blur, noise and JPEG at
each rung) finds the smallest pixels per module that still decodes;
`module mm = max(0.4, rung / 3.94 × 1.25)` and `min side = totalModules × module mm`, rounded up
to the millimetre. `estimate.moduleMm` is unrounded so a print at exactly `minSideCm` meets it. Black on
white version 10 decodes down to 1.6 px/module, which gives 0.51 mm modules and a 3.3 cm side.
Calibrate the constants with printed sheets, not the code.

## Verdict

`red` if any finding is an error, `amber` if any is a warning, else `green`. `passed`/`total`
count lab cases ("passed N of M lab tests").

### Findings

| code                     | severity | params                                 | meaning                                                          |
| ------------------------ | -------- | -------------------------------------- | ---------------------------------------------------------------- |
| `decode_failed`          | error    |                                        | zxing reads nothing from the clean image                         |
| `decode_mismatch`        | error    | `case` (`clean` or a lab id)           | zxing reads different bytes                                      |
| `lab_case_failed`        | warning  | `case`, `category`                     | a lab case does not decode                                       |
| `contrast_too_low`       | error    | `ratio`, `paint`, `index`, `min` (3)   | worst paint vs background under 3:1                              |
| `contrast_borderline`    | warning  | `ratio`, `paint`, `index`, `min` (4.5) | worst paint vs background under 4.5:1                            |
| `inverted_polarity`      | warning  |                                        | a paint is lighter than the background; some scanners skip these |
| `quiet_zone_small`       | warning  | `modules`, `min` (4)                   | quiet zone under 4 modules                                       |
| `module_scale_small`     | warning  | `scale`, `min` (0.75)                  | modules drawn under 75% of their cell                            |
| `logo_over_budget`       | error    | `usage`                                | logo covers more than the render budget allows                   |
| `logo_near_budget`       | warning  | `usage`                                | logo uses 85–100% of the budget                                  |
| `print_module_small`     | warning  | `moduleMm`, `minModuleMm`, `minSideCm` | `printSideMm` is under the estimate's side (or the 0.4 mm floor) |
| `print_size_unknown`     | warning  |                                        | no ladder rung decoded, so there is no print estimate            |
| `transparent_background` | info     |                                        | judged as if printed on white                                    |
| `advisory_decode_failed` | info     | `decoder` (its name), `result`         | the advisory decoder failed or disagreed                         |

### Fixes

| code                    | params      | when                                                                                                                    |
| ----------------------- | ----------- | ----------------------------------------------------------------------------------------------------------------------- |
| `increase_contrast`     | `minRatio`  | contrast finding (4.5), or a lighting case failed under 7:1 (7)                                                         |
| `set_ecl_h`             |             | level is not H and the clean decode, a lab case or the logo budget fails                                                |
| `shrink_logo`           | `maxRatio`  | logo near or over budget; over it, the renderer's limit when given; else size × √(0.85 / usage), below the current size |
| `increase_quiet_zone`   | `modules`   | quiet zone under 4                                                                                                      |
| `increase_module_scale` | `minScale`  | scale under 0.75, or a resolution/optics case failed under 0.9                                                          |
| `disable_inverted`      |             | inverted polarity                                                                                                       |
| `enlarge_print_size`    | `minSideCm` | `print_module_small`                                                                                                    |

## Tests

`pnpm --filter @quiet-render/check test`
