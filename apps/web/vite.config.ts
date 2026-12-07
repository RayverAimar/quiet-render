import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { defineConfig, type Plugin } from "vitest/config";
import { CSP_META, SECURITY_HEADERS } from "./csp.ts";

// The dev server injects inline styles and an HMR socket, which this policy forbids.
function cspMeta(): Plugin {
  return {
    name: "quiet-render:csp-meta",
    apply: "build",
    transformIndexHtml: () => [
      {
        tag: "meta",
        attrs: { "http-equiv": "Content-Security-Policy", content: CSP_META },
        injectTo: "head-prepend",
      },
    ],
  };
}

const pwa = VitePWA({
  registerType: "prompt",
  injectRegister: false,
  includeAssets: ["favicon.svg", "icons/apple-touch-icon.png", "theme.js"],
  manifest: {
    name: "Quiet Render",
    short_name: "Quiet Render",
    description: "QR codes in your style, scan-tested before you print.",
    lang: "es",
    display: "standalone",
    start_url: "/",
    scope: "/",
    background_color: "#f3f2ef",
    theme_color: "#f3f2ef",
    icons: [
      { src: "icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  },
  workbox: {
    globPatterns: [
      "**/*.{js,css,html,svg,png,woff2,wasm}",
      // The label sheet embeds these into its PDFs; browsers load only the woff2 ones.
      "**/instrument-sans-latin*-500-normal-*.woff",
    ],
    maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
    cleanupOutdatedCaches: true,
    navigateFallback: "index.html",
  },
});

const { VITEST } = process.env;

// Optional jsPDF helpers (HTML to PDF) the app never calls: keep their 600 kB out of the build.
const unused = new URL("./src/lib/unused-module.ts", import.meta.url).pathname;
const UNUSED_JSPDF_HELPERS = Object.fromEntries(
  ["canvg", "dompurify", "html2canvas"].map((name) => [name, unused]),
);

export default defineConfig({
  plugins: [react(), cspMeta(), ...(VITEST ? [] : [pwa])],
  resolve: { alias: UNUSED_JSPDF_HELPERS },
  worker: { format: "es" },
  build: { target: "es2022", sourcemap: true },
  preview: { headers: SECURITY_HEADERS },
  test: { environment: "node", include: ["src/**/*.test.ts", "*.test.ts"] },
});
