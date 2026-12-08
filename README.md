# Quiet Render

A QR code generator that runs entirely in your browser. Design the code, and a scan check proves it
still reads before you print it, with the smallest safe print size. Nothing you type leaves the
device: no server, no analytics, no third-party requests, and it works offline once loaded.

**Use it:** https://rayveraimar.github.io/quiet-render/

- Links, WiFi, contacts, email, SMS, WhatsApp, phone and calendar events, with warnings for
  look-alike domains, hidden characters and dial codes. It never makes payment codes.
- Colours, module and eye shapes, a logo, a frame with a caption, and PNG, SVG or PDF output in px
  or cm.
- Batch: one code per row of a CSV, as a ZIP or a sheet of labels.
- Read: open a QR image and see what it really does before you trust it.

## Development

Node 22 or later and pnpm.

```sh
pnpm install
pnpm dev        # http://localhost:5173
pnpm check      # lint, typecheck and unit tests
pnpm e2e        # Playwright
```

The workspace has four packages (`encoder`, `payloads`, `render`, `check`) and the web app in
`apps/web`; `docs/ARCHITECTURE.md` explains how they fit.

## License

MIT
