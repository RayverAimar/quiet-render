# @quiet-render/encoder

QR Code Model 2 encoder (ISO/IEC 18004) in TypeScript. No runtime dependencies, no DOM; runs in
browsers, workers and Node.

## API

```ts
import { encodeText, encodeBytes, encodeSegments, DataTooLongError } from "@quiet-render/encoder";

const qr = encodeText("¿Dónde está?", { ecl: "M" });
```

| Export                                   |                                                                                                                                          |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `encodeText(text, options?)`             | Optimal mix of numeric, alphanumeric and byte (UTF-8) segments. `eci: true` adds an ECI 26 designator when the text is not ASCII.        |
| `encodeBytes(bytes, options?)`           | Same optimizer over raw bytes.                                                                                                           |
| `encodeSegments(segments, options?)`     | Uses `InputSegment[]` as given: `{ mode: "numeric" \| "alphanumeric", text }`, `{ mode: "byte", bytes }`, `{ mode: "eci", assignment }`. |
| `DataTooLongError`                       | Thrown when no version in `minVersion..maxVersion` fits; carries `bitsNeeded` and `bitsAvailable`.                                       |
| `isDark(qr, x, y)`                       | `false` outside the symbol.                                                                                                              |
| `ecCapacity(block)`                      | `floor(ecCodewords / 2)`, the codeword errors a block corrects.                                                                          |
| `getVersionCapacity(version, ecl, mode)` | Characters one segment of `mode` fits in that symbol.                                                                                    |
| `largestByteCapacity(options?)`          | UTF-8 bytes any text fits in version 40 at `options.ecl`, less the ECI designator when `eci` is set.                                     |
| `fitsLargest(text, options?)`            | Whether the text fits version 40 with `options`; settled by `largestByteCapacity` when it can, by encoding otherwise.                    |

Options (`EncodeOptions`): `ecl` (default `"M"`), `minVersion`/`maxVersion` (1–40), `mask` (0–7 or
`"auto"`), `boostEcl` (default `true`: raise the level while the version stays the same), `eci`.

The smallest version that fits is chosen, segmenting the input optimally for that version's
character count widths. `"auto"` picks the mask with the lowest penalty, the lowest mask number on
ties.

### Result fields for renderers

- `modules`, `kinds`, `codewordOf`: row-major, `size * size`, index `y * size + x`.
- `codewordOf[i]` is the index into the **interleaved** codeword sequence (the order codewords are
  placed in the symbol) of the codeword module `i` carries, or `-1` for function patterns,
  format/version information and the remainder bits. Each codeword covers exactly 8 modules.
- `blocks` are in the standard's order (short blocks of group 1 first). `codewordIndices` lists
  the block's data codewords, then its EC codewords, as interleaved indices.
  `blockOfCodeword[c]` is the inverse mapping.
- `segments` are the segments written, as `{ mode, count }`; for ECI, `count` is the assignment
  number.

## Penalty rules

N1–N4 follow Table 11. Two readings that the text leaves open:

- N3 matches the 1:1:3:1:1 pattern at any scale with a light run of 4 units on either side,
  scores each side separately, and treats the area outside the symbol as light.
- N4 rates a deviation of exactly 5k% from 50% dark as k−1.

Both match Nayuki's library. zxing differs on both: it only matches the unscaled pattern and rates an exact 5k% deviation as k.

## Testing

`pnpm --filter @quiet-render/encoder test`:

- Exhaustive GF(256) multiplication, division and inverse; generator polynomials against Annex A;
  format and version BCH codes against Annexes C and D; the Annex I `01234567` 1-M codewords;
  table totals, block structure and capacities.
- Differential oracle: [Project Nayuki's QR Code generator](https://github.com/nayuki/QR-Code-generator)
  (MIT, vendored in `test/vendor/` with its license, used only in tests). Seeded fast-check runs
  compare module matrices, chosen version, level and mask bit for bit across all levels, all
  forced masks and auto mask, up to version 40, plus the penalty of every mask.
- Segment optimizer checked against brute force on short strings and never longer than a single
  byte segment.
- Round trip: symbols are rasterized with a 4-module quiet zone and decoded by zxing-wasm (wasm
  loaded from `node_modules`) and jsQR: Spanish, emoji, numeric, alphanumeric, mixed and ECI text,
  every level and mask, and near-capacity payloads up to version 40.
- Structure: `codewordOf`, `blocks` and `kinds` are checked by reading the codewords back out of
  the symbol and verifying each block's Reed–Solomon remainder.
- Performance: a version 40 encode averages under 50 ms.
