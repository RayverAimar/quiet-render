# Quiet Render — UX and scope

Name and copy live in the i18n catalog; the product name is a single constant (`APP_NAME`).

## Scope (no artificial limit: build all of it, well)

v1 includes everything below: all content types (URL, text, WiFi, WhatsApp, contact/vCard, email,
SMS, phone, location, calendar event), templates, colors (solid, linear and radial gradients,
separate eye colors, transparent background), module and eye shapes, logo with the computed budget
and "make room for my logo", frames with text, advanced settings, scan check with print size,
exports (SVG, PNG with DPI, vector PDF, clipboard, Web Share), share design via URL fragment, saved
designs (IndexedDB), batch CSV → ZIP and label-sheet PDF, PWA offline, Spanish and English, light and
dark themes, a "scan from another phone" full-screen mode, and a "what will this QR do?" scanner
(import an image/camera and show the decoded content and its safety analysis) — local only.

## Safety rules in the UI

- Payment payloads (EMV) are refused with an explanation; never shown back.
- URL risk findings are shown next to the field (danger blocks the green verdict).
- Bidi/zero-width characters are flagged.
- Share links exclude content by default; including it requires an explicit, warned opt-in; WiFi
  passwords are never included.
- Wording: never "guaranteed"/"always scans"; say "passed N of M lab tests".

## UX specification (from the plan, adjusted by the review)

Principles: mobile-first (393 px), one primary action visible at all times (Download), design controls live in a bottom sheet on mobile and a side panel on desktop, **the preview never moves under the thumb**, and defaults are already good so no control is mandatory.

### Information architecture

```
/                  Create (single screen: content + style + export)
/batch             Batch from CSV
/saved             My designs (IndexedDB)
/about             Privacy: what runs where, how to verify, source link
#d=<encoded>       Shared design opened on /   (fragment, never sent to a server)
```

No router library required; three views and a hash. Language toggle ES/EN (default from `navigator.language`), light/dark.

### Flow A: create in under 10 seconds

Screen (mobile, top to bottom):

1. **Type chips** (horizontally scrollable): `URL · Texto · WiFi · WhatsApp · Contacto · Email · SMS · Ubicación · Evento`. Default selected: URL, with the field focused and the keyboard open.
2. **Input** for the selected type. URL: one field, auto-prepends `https://` if missing, trims whitespace, validates softly (warning, not blocking).
3. **Live preview** (sticky card, ~60% of the viewport width) updating on every keystroke after ~150 ms debounce, rendering via the encoder in a worker (target under 30 ms for typical payloads).
4. **Scan status pill** under the preview: green "Escanea bien / Scans well" or amber/red (see below).
5. **Primary button: "Descargar PNG"** with a small split menu (SVG, PDF, copy to clipboard). On a phone also "Compartir" (Web Share API with file, where supported).
6. **"Personalizar / Customize"** handle opens the style sheet.

Ten-second path: open -> paste URL -> tap Download. No required choice. The download file name is derived from the content (`menu-ejemplo-com.png`).

### Flow B: deep customization (style sheet / side panel)

Tabs: **Plantillas · Colores · Formas · Logo · Marco · Avanzado**.

- **Plantillas / Templates**: 8-10 presets as thumbnails rendered live with the user's actual content (not stock images): Clásico (black on white), Alto contraste, Redondeado, Puntos, Marca (accent color), Degradado, Sello (circular frame), Minimal-eye, Foto-copia (B/W, thick modules for photocopies), Impresión (large quiet zone, EC H). Tapping a template sets everything; user can then tweak.
- **Colores / Colors**: foreground (solid or linear/radial gradient with 2-3 stops), background (solid or transparent), separate eye color (outer ring / inner pupil). Palette suggestions derived from the logo when present. Live contrast ratio readout next to the pickers.
- **Formas / Shapes**: module shape (square, rounded, dots, diamond-ish "classy", connected/liquid if time), eye frame shape (square, rounded, circle, leaf), eye pupil shape (square, rounded, dot). Module scale slider (0.7-1.0) with a hard floor (below ~0.75 the checker warns).
- **Logo**: upload (PNG/SVG/JPG, processed locally), size slider (0-30% of the width, capped by the capacity budget), "clear space behind logo" toggle (removes modules under logo, rounded/square/circle mask), padding. The slider's max is **computed**, not guessed: the encoder knows how many data/EC codewords exist, so it can compute the maximum obscured area the error correction can recover (see scannability).
- **Marco / Frame**: none, square border, rounded border, banner bottom with text ("Escanea la carta"), speech-bubble, with text font from 4 bundled fonts (no network font loading), frame color. Text is converted to paths in SVG export so it renders everywhere (or font embedded, decide in week 4).
- **Avanzado**: error correction level (Auto/L/M/Q/H), quiet zone (modules, minimum 4 shown in red if lower; the spec requires it), mask (Auto or 0-7), minimum version, output size in px/mm and DPI, "Prepare for print" toggle.

**Auto EC rule:** logo present -> H (and tell the user why in one line); otherwise Q for print, M for screen. Invisible to a casual user, visible to an advanced one.

### Flow C: batch CSV (`/batch`)

1. Drop a CSV (or paste rows). Parse in a worker (Papa Parse or a 60-line RFC 4180 parser, own it; fewer deps).
2. **Column mapper**: pick the column for the QR payload, or write a template string `https://ejemplo.com/mesa/{{numero}}`; pick the column for the file name and optionally a caption below the code (e.g. "Mesa 12").
3. Table preview of the first 10 rows with live thumbnails; row errors flagged inline (empty, too long for max version, duplicates).
4. Style: "Use the current design" (from `/`), with the scan check run on a sample (first, last, longest payload) not all rows, plus full decode pass optional.
5. **Generate**: progress bar, runs in a worker, chunked so the UI stays responsive; 1,000 rows target under about 20 s on a mid phone (target, to be measured). Output: ZIP of SVG or PNG (use `fflate`, small, verify before adding) and an optional PDF sheet (grid of N per page with captions) for printing labels.
6. Report: "998 generated, 2 skipped (see list)". Failed rows downloadable as CSV.

### Flow D: export

- **PNG**: size picker by pixels or by printed size (e.g. 5 cm at 300 DPI = 591 px), transparent background option. Default 1024 px.
- **SVG**: single optimized `<path>` per color group, no embedded fonts, `viewBox` in module units, logo embedded as `<image>` data URI (and note it). Deterministic output (good for tests and for TK).
- **PDF**: vector PDF, size in mm, centered with crop margin; write a minimal PDF writer or use `pdf-lib`/jsPDF (verify bundle size, unverified). Vector matters for print; do not embed a raster in a PDF.
- **Copy to clipboard** (PNG) and **Web Share** on mobile.

### Flow E: share design (URL fragment)

- A **design spec** is a small versioned JSON (`{v:1, ec, modules:{shape,scale}, eyes:{...}, fg:{type,stops}, bg, frame:{...}, quiet}`), compressed (deflate via `CompressionStream`, where supported, with fallback) and base64url into `#d=`. Typical size 150-400 chars.
- **Default excludes the content** (your WiFi password never ends up in a link); a checkbox "include content" is off by default and labeled with a warning.
- **Logo**: not included in fragments by default (too big). Option: embed a downscaled logo (max ~64x64 PNG/SVG, capped near 2-4 KB) with a note; otherwise the recipient sees a placeholder and uploads their own. This is a deliberate limit; say so in the UI.
- Opening a link applies the design to an empty content field and shows "Design loaded from link" with an Undo.
- Fragment never hits the server (verified behavior of URL fragments by HTTP semantics, RFC 3986: fragment is client-side only), so the privacy claim holds even on a shared Cloudflare host.

### Scannability warning: how it is shown

Three layers, cheapest first, all local:

1. **Static checks (instant, no decode):** contrast ratio between modules and background (WCAG-style luminance ratio; for QR the important thing is also polarity: light-on-dark inverted codes are not read by all scanners, warn), module scale, quiet zone under 4, logo area vs recoverable capacity computed from EC level and version, minimum module size in the chosen print size (e.g. under ~0.4 mm per module on paper: warn), gradient endpoint contrast (check the lightest foreground stop against the background).
2. **Decode test (debounced 400 ms, in a worker):** render to a canvas bitmap exactly as exported, decode with a real decoder (`zxing-wasm` reader, MIT, active: verified pushed 2026-11-30, https://github.com/Sec-ant/zxing-wasm; load lazily, only after first idle; its wasm size is unverified, measure it) and compare decoded text to the input. This is the ground truth: "does what I'm showing decode to what I typed".
3. **Stress decode (on Download and on demand):** decode again after degradations: downscale to 100 px, Gaussian blur, reduced contrast, slight rotation/perspective, grayscale. Pass rate becomes a **robustness score**.

UI: a pill under the preview.

- Green: "Escanea bien · Scans well" (all pass).
- Amber: "Puede fallar · May fail" (decode OK, stress fails or contrast between 3:1 and 4.5:1), "Enlace peligroso · Risky link" or "Fondo transparente · Transparent background" (judged on white).
- Red: "No se puede leer · Can't be read" only when the decode fails; a red that decodes names its rule ("Contraste bajo · Low contrast", "Logo muy grande · Logo too big"). Download button changes to "Descargar de todos modos" (a second tap, never silently blocked).
- The pill holds a short label; the sentence that explains it sits on its own line below, with the lab score and the print size. The check draws the code at the export's pixel width when that is coarser than its own, so the pill matches the file.
- Tapping the pill opens a plain list of causes, each with a **one-tap fix** ("Aumentar contraste", "Reducir logo a 18%", "Subir corrección a H", "Agregar margen"). This is the core UX: warnings are useless unless the fix is one tap.

Do not claim "guaranteed" without qualifiers; claim "tested with a real decoder, plus stress tests" and publish the test method. Real phones differ; add a "test with my phone" hint: a full-screen display mode to scan from another device.

### Key labels (ES / EN)

| Key              | Español (tú, Peruvian neutral)                                                                     | English                                                                        |
| ---------------- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| App tagline      | Códigos QR a tu estilo que pasan la prueba de lectura antes de imprimir. Sin cuentas, sin rastreo. | QR codes in your style, scan-tested before you print. No account, no tracking. |
| Content types    | Enlace · Texto · WiFi · WhatsApp · Contacto · Correo · SMS · Ubicación · Evento                    | Link · Text · WiFi · WhatsApp · Contact · Email · SMS · Location · Event       |
| Input URL        | Pega tu enlace                                                                                     | Paste your link                                                                |
| Download         | Descargar PNG                                                                                      | Download PNG                                                                   |
| Customize        | Personalizar                                                                                       | Customize                                                                      |
| Templates        | Plantillas                                                                                         | Templates                                                                      |
| Colors / Shapes  | Colores · Formas                                                                                   | Colors · Shapes                                                                |
| Logo             | Logo en el centro                                                                                  | Center logo                                                                    |
| Frame            | Marco con texto                                                                                    | Frame with text                                                                |
| Advanced         | Avanzado                                                                                           | Advanced                                                                       |
| Error correction | Corrección de errores                                                                              | Error correction                                                               |
| Quiet zone       | Margen blanco                                                                                      | Quiet zone                                                                     |
| Scan OK          | Escanea bien                                                                                       | Scans well                                                                     |
| Scan warn        | Puede fallar con poca luz o en tamaño pequeño                                                      | May fail in low light or at small sizes                                        |
| Scan fail        | No se puede leer. Toca para ver cómo arreglarlo.                                                   | Can't be read. Tap to see how to fix it.                                       |
| Download anyway  | Descargar de todos modos                                                                           | Download anyway                                                                |
| Privacy          | Tu contenido nunca sale de tu dispositivo.                                                         | Your content never leaves your device.                                         |
| Static note      | Este QR no caduca. Su destino no se puede cambiar después de imprimirlo.                           | This QR doesn't expire. Its destination can't be changed after printing.       |
| Share design     | Copiar enlace del diseño                                                                           | Copy design link                                                               |
| Share warning    | El enlace no incluye tu contenido, solo el estilo.                                                 | The link contains only the style, not your content.                            |
| Batch            | Generar varios desde CSV                                                                           | Generate many from CSV                                                         |
| Works offline    | Funciona sin internet                                                                              | Works offline                                                                  |

Accessibility: all controls reachable by keyboard; preview has an alt text with the content type and its name (never a password or the raw payload); color is never the only status signal (pill has icon + text); respect `prefers-reduced-motion` and `prefers-color-scheme`.

---
