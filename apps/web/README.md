# @quiet-render/web

The Quiet Render app: React 19, Vite 8, TypeScript. An offline PWA with no backend and no
third-party requests; fonts and the zxing wasm are bundled and served from the app's origin.

```bash
pnpm dev        # dev server (no CSP: Vite needs inline styles and its HMR socket)
pnpm build      # production build with the CSP meta and the service worker
pnpm test       # unit tests (vitest, node)
pnpm e2e        # Playwright against `vite preview`, which serves the real CSP header
pnpm shots      # screenshots of every route into .shots/ (run `pnpm preview` first)
pnpm icons      # regenerate public/icons from scripts/build-icons.mjs
```

## Layout

```
csp.ts                 the one definition of the policy: build meta, preview headers, public/_headers
src/app/               shell, hash router, route registry, theme
src/i18n/              typed catalog; messages/ holds the core groups and every engine code
src/ui/                design-system primitives (import from "../../ui")
src/styles/            tokens.css (the only place colours, type, spacing and motion are defined)
src/engine/            the two workers and their hooks
src/features/<name>/   one folder per screen
src/pwa/               service worker registration and the update prompt
```

## Adding a feature

A feature never edits shared files. Create `src/features/<name>/` with:

- `route.ts`: `export default defineRoute({ path, title, nav?, load })`. The registry
  (`src/app/routes.ts`) collects every `route.ts` with `import.meta.glob`; `nav` puts it in the
  navigation, ordered by `nav.order`.
- `messages.ts`: `export default defineMessages("<name>", { es: {…}, en: {…} })`. Both locales must
  have the same keys or it does not compile. Use them as `t(messages.keys.title, params)` with
  `const t = useT()`. A large feature splits its copy into `messages/<group>.ts`, each with its own
  namespace (`createStyle`, `createExport`).

Code two features share lives outside `features/`: `src/design/` (stored design, output size,
fixes, verdict), `src/export/` (files and downloads) and `src/content/` (content types and their
fields), each with its own `messages.ts` where it has copy.

Routes are hashes: `#/`, `#/saved`, `#/batch`, `#/read`, `#/about`. A share link `#d=<design>` opens
the Create page; `useLocation().share` holds the encoded design. `#/kit` shows every primitive.

All user copy goes through the catalog, Spanish (tú) and English. Engine codes are translated in
`src/i18n/messages/payloads.ts` and `check.ts` and rendered with `describeIssue`, `describeWarning`,
`describeFinding` and `describeFix`; `catalog.test.ts` fails when a code or a locale is missing.

## Engine

Both workers speak the small request/cancel protocol in `src/engine/rpc.ts`, start on first use and
drop work that was superseded before it began.

| Hook                                                                      | Worker              | Does                                                                                                                                                                                                              |
| ------------------------------------------------------------------------- | ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `useQr(text, design, { purpose?, logo? })`                                | `engine.worker.ts`  | `encodeText` → `layout` → `toSvg`, debounced 150 ms. Returns `{ status, svg, info }`; the last good SVG stays while a new one renders. `info` carries the symbol's measurements and the logo budget (`logoRoom`). |
| `useScanCheck(text, design, { purpose?, printSideMm?, logo?, enabled? })` | `checker.worker.ts` | rasterizes the design and runs `runCheck` with zxing, debounced 400 ms, with progress. Returns the `CheckReport`.                                                                                                 |

`logo` is `{ uri, aspect }`: a PNG data URI the workers embed (SVG) or decode once (raster). Calling
`engine` with `size` writes a pixel width into the SVG, and `checker` with `image` judges those exact
pixels instead of drawing its own: that is how an export is checked (`features/create/export`).

`text` is a payload built by a `@quiet-render/payloads` codec. Keep `design` referentially stable
(state or `useMemo`), since a new object restarts the work. The 180 kB glyph module loads only for
designs whose frame draws a caption.

## Create editor (`src/features/create`)

```
content/   one spec per content type (fields + codec) in types/, the generic form, notices, opt-in memory
editor/    undoable design + output size (history, persistence as "last design"), one-tap fixes, logo assets
preview/   fixed-size stage, verdict pill, findings dialog, export gate (verdict.ts)
style/     the six tabs; paint, palette, glyph and logo-budget helpers; logo upload (processLogo.ts)
export/    file name, PNG density (pHYs), SVG → canvas raster, lazy vector PDF, download/copy/share
```

- A content type is one file: `defineContent({ type, label, empty, fields, compile, title })`,
  listed in `content/registry.ts`. The form, validation and file name follow from it.
- Tabs read and change the design through `useEditor()`; what is being rendered comes from
  `useSession()`. `change(recipe, key)` takes a key so one slider drag is one undo step.
- Only the design, the output size and the re-encoded logo are stored (`quiet-render:last-design`).
  Content is stored only after the person opts in, and never its password fields.
- Every export renders the file, runs the scan check on its pixels and then delivers it: red needs a
  second tap, a decode mismatch is never exported, and a danger-level content warning must be
  acknowledged first.
- jsPDF and svg2pdf.js load on the first PDF export; jsPDF's HTML helpers are aliased to an empty
  module in `vite.config.ts`.

## Security

The policy has no `'unsafe-inline'`: styles ship as files and React sets `style` through the CSSOM.
The preview is an `<img>` of a blob URL, so SVG never enters the DOM. An uploaded logo, SVG included,
is also drawn through an `<img>` and re-encoded to PNG on a canvas, which strips its metadata. `e2e/smoke.spec.ts` fails on
any console error (CSP violations included) or request to another origin, and checks the app works
offline after the first visit. Hosts that do not read `public/_headers` must send the same header.
GitHub Pages sends no custom headers, so there the build's meta policy applies, without
`frame-ancestors` (which a meta tag cannot set).
