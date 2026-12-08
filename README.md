<div align="center">

<img src="apps/web/public/icons/icon-192.png" alt="" width="72">

# Quiet Render

**QR codes in your style, scan-tested before you print.**

[![Try it](https://img.shields.io/badge/try-rayveraimar.github.io-1d6a64?style=flat-square)](https://rayveraimar.github.io/quiet-render/)
[![Offline](https://img.shields.io/badge/PWA-works%20offline-16181d?style=flat-square)](#what-it-does)
[![Privacy](https://img.shields.io/badge/requests-zero%20third--party-1d6a64?style=flat-square)](#privacy)
[![Languages](https://img.shields.io/badge/ES%20·%20EN-bilingual-16181d?style=flat-square)](#what-it-does)
[![Node](https://img.shields.io/badge/node-%E2%89%A522-1d6a64?style=flat-square&logo=node.js&logoColor=white)](package.json)
[![License](https://img.shields.io/badge/license-MIT-16181d?style=flat-square)](LICENSE)

<sub>Design the code, and an independent decoder proves it still reads under blur, glare and bad
light before you download it, with the smallest size you can safely print. Everything runs in the
page: no account, no server, nothing you type leaves the device.</sub>

<br>

<img src="docs/screenshots/quiet-render-hero.webp" alt="Creating a teal QR code for a café menu with rounded modules and a frame that reads 'Escanea el menú', marked 'Escanea bien, seguro desde 225 px'" width="900">

</div>

---

## Screenshots

|                                                                                                                                                                    |                                                                                                                                                             |
| :----------------------------------------------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| <img src="docs/screenshots/quiet-render-style.webp" alt="The style panel with ten looks, module shapes, eyes, colour, logo and frame, next to a navy dotted code"> | <img src="docs/screenshots/quiet-render-read.webp" alt="The Read page warning 'No confíes en él' for a code that opens paypa1.com, a look-alike of PayPal"> |
| **Make it yours.** Looks, module and eye shapes, colours and gradients, a logo and a frame with a caption. Every change is re-checked.                             | **Read before you trust.** Open a QR image to see what it really does: look-alike domains, hidden characters and dial codes are called out.                 |
| <img src="docs/screenshots/quiet-render-batch.webp" alt="Batch: twelve table rows turned into twelve codes from a template, all ready">                            | <img src="docs/screenshots/quiet-render-dark-en.webp" alt="A WiFi code in English and the dark theme, marked 'Scans well, safe from 249 px'">               |
| **Batch.** One code per row of a CSV, from a column or a template, as a ZIP or a sheet of labels.                                                                  | **Spanish and English**, light and dark, keyboard and screen-reader friendly.                                                                               |

<p align="center"><img src="docs/screenshots/quiet-render-phone.webp" alt="Creating a framed code on a phone, with Estilo and Descargar in the bottom bar" width="240"></p>

## What it does

- **Content.** Links (with campaign tracking), WiFi, contacts, email, SMS, WhatsApp, phone calls,
  places and calendar events, each with its own form and correct escaping.
- **A scan check, not a promise.** Every design is decoded by [zxing](https://github.com/zxing-cpp/zxing-cpp)
  after seeded blur, low resolution, perspective, glare and low contrast. The verdict says
  _Escanea bien_, _Puede fallar_ (and why) or _Probablemente ilegible_, with one-tap fixes, and
  tells you the smallest safe size in pixels or centimetres.
- **Safety for the people who scan.** Warnings for look-alike domains, hidden and direction-flipping
  characters, credentials in links, open WiFi and USSD dial codes such as call forwarding. It never
  makes payment codes.
- **Output.** PNG at any size or DPI, SVG and PDF, a full-screen mode to show a code, a design
  library on the device and share links that leave the content out unless you add it.
- **Offline.** Installable as an app; after the first visit it works with no connection.

## Privacy

There is no backend. Fonts, the decoder's WebAssembly and every asset are served from the same
origin, a strict Content Security Policy forbids anything else, and the end-to-end tests fail on
any request to another origin. Saved designs live in IndexedDB on your device.

## Development

Node 22 or later and pnpm.

```sh
pnpm install
pnpm dev        # http://localhost:5173
pnpm check      # lint (Biome + knip), typecheck and unit tests
pnpm e2e        # Playwright end-to-end tests
pnpm build      # apps/web/dist, the site GitHub Pages serves
```

Every push to `main` is linted, tested and published to GitHub Pages
([`.github/workflows/pages.yml`](.github/workflows/pages.yml)).

### Layout

```
packages/encoder    QR encoder written from scratch (ISO/IEC 18004), zero dependencies
packages/payloads   content builders, parsers and the safety analysis (links, hidden characters, dial codes)
packages/render     design schema, layout, SVG and canvas output, logo budget
packages/check      the scan check: zxing, degradations, print-size estimate, verdict and fixes
apps/web            the React + Vite PWA
```

[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) explains how they fit together and
[docs/UX.md](docs/UX.md) the product decisions.

## License

[MIT](LICENSE). Bundled fonts are under the SIL Open Font License; the app lists them in its
credits.
