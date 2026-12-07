import { deflateSync } from "node:zlib";
import { expect, type Page, test } from "@playwright/test";
import { pngFacts, pngWithText } from "./support/png";

test.use({ locale: "es-PE" });

const SECRET = "Author=Jane GPS=-12.0464,-77.0428 tracking-id-XYZ123";
const SENT = pngWithText(2000, SECRET);
const LOGO_URI = `data:image/png;base64,${SENT.toString("base64")}`;
const DESIGN = {
  v: 1,
  logo: { assetId: "a", sizeRatio: 0.2, padding: 1, shape: "rounded", clearModules: true },
};

async function storedLogo(page: Page): Promise<Buffer> {
  let uri = "";
  await expect
    .poll(async () => {
      uri = await page.evaluate(
        () => JSON.parse(localStorage.getItem("quiet-render:last-design") ?? "{}").logo?.uri ?? "",
      );
      return uri;
    })
    .toMatch(/^data:image\/png;base64,/);
  return Buffer.from(uri.slice(uri.indexOf(",") + 1), "base64");
}

function expectRedrawn(png: Buffer): void {
  const facts = pngFacts(png);
  expect(facts.chunks).not.toContain("tEXt");
  expect(png.toString("latin1")).not.toContain("tracking-id");
  expect(Math.max(facts.width, facts.height)).toBeLessThanOrEqual(512);
}

test("a logo from a share link is redrawn before it is kept", async ({ page }) => {
  expect(pngFacts(SENT).chunks).toContain("tEXt");
  const json = JSON.stringify({ v: 1, design: DESIGN, logo: { uri: LOGO_URI, aspect: 1 } });
  await page.goto(`/#d=${deflateSync(json).toString("base64url")}`);
  await expect(page.getByText("Diseño cargado desde el enlace.")).toBeVisible();
  expectRedrawn(await storedLogo(page));
});

test("a logo from an imported design file is redrawn before it is kept", async ({ page }) => {
  const file = { kind: "quiet-render/design", v: 1, name: "Ajeno", design: DESIGN };
  const text = JSON.stringify({ ...file, logo: { uri: LOGO_URI, aspect: 1 } });
  await page.goto("/#/saved");
  await page
    .getByLabel("Archivos de diseño")
    .setInputFiles({ name: "ajeno.json", mimeType: "application/json", buffer: Buffer.from(text) });
  await page.getByRole("button", { name: "Abrir" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Crea tu código QR" })).toBeVisible();
  expectRedrawn(await storedLogo(page));
});
