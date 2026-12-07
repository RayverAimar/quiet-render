# Quiet Render — architecture

Quiet Render is a QR code generator that runs entirely in the browser. Tagline: **"Know it scans
before you print."** The user's content never leaves the device. Every export is decoded by an
independent decoder (zxing) before it is offered as "passed", and the app tells the user the
smallest physical size the design can be printed at.

## Principles

1. **The engine is framework-agnostic and DOM-free.** `encoder`, `payloads`, `render` and `check`
   run in browsers, Web Workers and Node. A later ticketing project (with a server) reuses them.
2. **Verification is never circular.** The pass/fail gate is zxing-wasm, never our own decoder.
3. **No third-party network requests.** All assets (fonts, wasm) are self-hosted. CI proves it.
4. **Safety for people.** Never generate payment QR codes (EMV merchant-presented payloads); warn
   about risky URLs (phishing-style hosts, non-HTTPS, credentials in URLs); logos are re-encoded
   rasters or SVG rendered through `<image>` only; share links exclude content by default.
5. **Honest claims.** "Passed N of M lab tests", never "guaranteed to scan".

## Packages

| Package                  | Responsibility                                                                                                                                                                                                                                                                                                   |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@quiet-render/encoder`  | QR encoder from scratch (ISO/IEC 18004): segments (numeric, alphanumeric, byte, ECI UTF-8), version selection, Reed–Solomon over GF(256), interleaving, function patterns, format/version BCH, 8 masks with N1–N4 penalties. Exposes `kinds`, `codewordOf`, `blocks`, `blockOfCodeword`. Zero dependencies.      |
| `@quiet-render/payloads` | Builders, parsers and validators for content types (URL, text, WiFi, WhatsApp, vCard 3.0, email, SMS, phone, geo, calendar event), with correct escaping. Safety analysis: EMV payment payload detection, URL risk analysis.                                                                                     |
| `@quiet-render/render`   | Versioned design schema (valibot) with migrations; layout to an intermediate representation (IR); SVG string output; Canvas 2D output; exact logo budget per error correction block; "make room for my logo" solver; presets.                                                                                    |
| `@quiet-render/check`    | Scan verification with zxing-wasm (self-hosted wasm), seeded deterministic degradations (blur, downscale, rotation/perspective, JPEG-like noise, low contrast, glare), static checks (contrast, quiet zone, module size), print-size estimate. Returns a green/amber/red verdict with reasons and one-tap fixes. |
| `apps/web`               | React + Vite + TypeScript PWA. Mobile-first editor, Spanish and English, offline, exports SVG/PNG (with DPI)/PDF, share design via URL fragment, saved designs (IndexedDB), batch CSV → ZIP.                                                                                                                     |

## Encoder contract

See `packages/encoder/src/types.ts`. Public functions:

```ts
encodeText(text: string, options?: EncodeOptions): QrCode   // chooses optimal-enough segments; UTF-8 with ECI when non-ASCII
encodeBytes(bytes: Uint8Array, options?: EncodeOptions): QrCode
encodeSegments(segments: InputSegment[], options?: EncodeOptions): QrCode
class DataTooLongError extends Error
```

The error correction capacity of block `b` is `floor(blocks[b].ecCodewords / 2)` codeword errors
(erasures count double as much capacity, but we budget as errors to be conservative).

## Logo budget (render)

A logo covers a set of modules. A codeword is "damaged" if any of its modules is covered. For each
block, damaged codewords must be ≤ `floor(ecCodewords / 2) * safety` (safety default 0.5, i.e.
half of each block's capacity is reserved for print and camera noise). Function patterns (finder,
timing, alignment, format, version) must never be covered. The final word is always a zxing decode
of the rendered worst case.

## Verdicts (check)

- **green** — static checks pass and zxing decodes the exact payload under all lab degradations.
- **amber** — decodes clean but fails some degradations, or a static check is borderline.
- **red** — does not decode, decodes to different bytes, or a hard rule is broken. Red blocks export
  unless the user explicitly overrides (never for "decodes to different bytes").
