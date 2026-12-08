# CLAUDE.md

Guidance for Claude Code in this repository.

## Project

**Quiet Render**: a QR code generator that runs 100% in the browser (PWA, offline), with deep
customization and a scan check that proves a design still scans, plus the smallest printable size.
Architecture and contracts: `docs/ARCHITECTURE.md`. Personal side project, public on GitHub and deployed to GitHub Pages on every push to `main`
(`.github/workflows/pages.yml`).

## Layout (pnpm workspaces)

- `packages/encoder` — QR encoder written from scratch, zero dependencies.
- `packages/payloads` — content-type builders/parsers/validators and safety analysis.
- `packages/render` — design schema, layout IR, SVG/Canvas output, logo budget.
- `packages/check` — zxing-based scan verification, degradations, print-size estimate.
- `apps/web` — React + Vite + TypeScript PWA.

## Commands (repo root)

```bash
pnpm install
pnpm lint        # biome check . && knip (unused exports and deps in apps/web)
pnpm lint:fix
pnpm typecheck   # tsc per package
pnpm test        # vitest per package
pnpm dev         # web app
pnpm e2e         # Playwright (apps/web)
pnpm check       # lint + typecheck + test
```

Run `pnpm check` before calling any task done. Lint, types and tests must be clean.

## Conventions

- Biome 2.x is the only lint/format tool. No ESLint or Prettier.
- TypeScript at its strictest (`tsconfig.base.json`). Zero errors is the baseline.
- Dependencies pinned EXACT (`.npmrc` save-exact). Add only what is needed.
- ESM everywhere. Code, identifiers, comments and commit messages in English. User-facing copy is
  Spanish and English via the i18n catalog.
- Comments only where the reason is non-obvious (a spec or scanner quirk), one short line. Never
  narrate what code does, no section banners, no JSDoc on obvious members, no dead code.
- Healthy code: small modules, correct abstractions (shared shapes over copy-paste), names that say
  what things are, no AI-sounding verbosity in code, docs or UI copy.
- UI: a deliberate visual theme with design tokens (color, type, spacing, radius) defined once;
  reusable primitives; no generic "AI template" look (no default gradients/glassmorphism/emoji
  headings). Mobile-first at 393 px, accessible, light and dark.
- Engine packages (`encoder`, `payloads`, `render`, `check`) must not touch the DOM; they run in
  browsers, workers and Node.
- No third-party network requests from the app, ever. Self-host fonts and wasm.
- Never generate payment QR codes; refuse EMV merchant-presented payloads.
- Do not commit unless the owner asks.
