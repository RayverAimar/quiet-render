// Screenshots of every route at phone and desktop sizes, light and dark, into .shots/.
// Usage: pnpm build && pnpm preview & pnpm shots [base URL]
import { mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";

const base = process.argv[2] ?? "http://localhost:4173";
const out = new URL("../.shots/", import.meta.url);
const routes = {
  create: "/",
  saved: "/saved",
  batch: "/batch",
  read: "/read",
  about: "/about",
};
const sizes = { phone: { width: 393, height: 852 }, desktop: { width: 1440, height: 900 } };

mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
for (const [sizeName, viewport] of Object.entries(sizes)) {
  for (const colorScheme of ["light", "dark"]) {
    const context = await browser.newContext({ viewport, colorScheme, locale: "es-PE" });
    const page = await context.newPage();
    page.on("console", (message) => {
      if (message.type() === "error")
        console.error(`[${sizeName} ${colorScheme}] ${message.text()}`);
    });
    for (const [name, path] of Object.entries(routes)) {
      await page.goto(`${base}/#${path}`);
      await page.reload();
      if (name === "create") {
        await page.getByRole("textbox").first().fill("ejemplo.com/carta");
        await page.locator(".ui-pill:not(.ui-pill--busy)").waitFor();
      }
      await page.waitForTimeout(300);
      const file = new URL(`${name}-${sizeName}-${colorScheme}.png`, out);
      await page.screenshot({ path: file.pathname });
    }
    await context.close();
  }
}
await browser.close();
