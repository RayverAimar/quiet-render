import { readFile } from "node:fs/promises";
import { expect, type Page, test } from "@playwright/test";
import { watch } from "./support/watch";

test.use({ locale: "es-PE" });

const LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="#b3261e"/><circle cx="32" cy="32" r="14" fill="#fff"/></svg>`;

async function pickTemplate(page: Page, name: string): Promise<void> {
  await page.goto("/#/");
  await openPart(page, "Aspecto");
  await page
    .getByRole("radiogroup", { name: "Plantillas" })
    .getByText(name, { exact: true })
    .click();
}

async function openPart(page: Page, part: string): Promise<void> {
  const pill = page.getByRole("button", { name: new RegExp(`^${part}`) });
  if ((await pill.getAttribute("aria-expanded")) !== "true") await pill.click();
}

function moduleShape(page: Page): Promise<string> {
  return page.evaluate(
    () =>
      JSON.parse(localStorage.getItem("quiet-render:last-design") ?? "{}").design?.modules.shape,
  );
}

function toast(page: Page) {
  return page.locator(".ui-toast");
}

function arrival(page: Page) {
  return page.getByRole("status").filter({ has: page.getByRole("button", { name: "Deshacer" }) });
}

test("a saved design survives a reload and opens back in Create", async ({ page, baseURL }) => {
  const seen = watch(page, baseURL);
  await page.goto("/");
  await page.getByRole("textbox", { name: "Enlace" }).fill("ejemplo.com/carta");
  await openPart(page, "Logo");
  await page
    .getByLabel("Subir logo", { exact: true })
    .setInputFiles({ name: "logo.svg", mimeType: "image/svg+xml", buffer: Buffer.from(LOGO_SVG) });
  await pickTemplate(page, "Todo puntos");
  await expect.poll(() => moduleShape(page)).toBe("dots");

  await page.goto("/#/saved");
  await page.getByRole("button", { name: "Guardar el diseño actual" }).click();
  await page.getByRole("button", { name: "Guardar diseño", exact: true }).click();
  await expect(toast(page).filter({ hasText: "Guardado como «Diseño 1»." })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { level: 2, name: "Diseño 1" })).toBeVisible();

  await page.getByRole("button", { name: "Más acciones para Diseño 1" }).click();
  await page.getByRole("menuitem", { name: "Cambiar nombre" }).click();
  await page.getByRole("textbox", { name: "Nombre" }).fill("  Carta   del  día ");
  await page.getByRole("button", { name: "Guardar nombre" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Carta del día" })).toBeVisible();

  await pickTemplate(page, "Clásico");
  await expect.poll(() => moduleShape(page)).toBe("square");

  await page.goto("/#/saved");
  await page.getByRole("button", { name: "Abrir" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Crea tu código QR" })).toBeVisible();
  await expect(arrival(page)).toContainText("Diseño abierto desde Mis diseños.");
  await expect.poll(() => moduleShape(page)).toBe("dots");
  await openPart(page, "Logo");
  await expect(page.getByRole("img", { name: "Tu logo" })).toBeVisible();

  await arrival(page).getByRole("button", { name: "Deshacer" }).click();
  await expect(arrival(page)).toHaveCount(0);
  await expect.poll(() => moduleShape(page)).toBe("square");
  // Opening is an edit like any other: the editor's own undo brings the opened design back.
  await page.locator(".create-undo").getByRole("button", { name: "Deshacer" }).click();
  await expect.poll(() => moduleShape(page)).toBe("dots");

  expect(seen.errors).toEqual([]);
  expect(seen.foreign).toEqual([]);
});

test("export, import, duplicate and delete with undo", async ({ page }) => {
  await page.goto("/#/saved");
  await page.getByRole("button", { name: "Guardar el diseño actual" }).click();
  await page.getByRole("button", { name: "Guardar diseño", exact: true }).click();
  await page.getByRole("button", { name: "Más acciones para Diseño 1" }).click();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("menuitem", { name: "Exportar archivo" }).click(),
  ]);
  expect(download.suggestedFilename()).toBe("diseno-1.json");
  const exported = await readFile(await download.path());

  await page.getByLabel("Archivos de diseño").setInputFiles([
    { name: "design.json", mimeType: "application/json", buffer: exported },
    { name: "broken.json", mimeType: "application/json", buffer: Buffer.from('{"v":99}') },
  ]);
  await expect(page.getByText("1 ya estaba guardado.")).toBeVisible();
  await expect(page.getByText(/«broken\.json»/)).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Diseño 1" })).toHaveCount(1);

  await page.getByRole("button", { name: "Más acciones para Diseño 1" }).first().click();
  await page.getByRole("menuitem", { name: "Duplicar" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Diseño 1 (copia)" })).toBeVisible();

  await page.getByRole("button", { name: "Más acciones para Diseño 1 (copia)" }).click();
  await page.getByRole("menuitem", { name: "Eliminar" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Diseño 1 (copia)" })).toHaveCount(0);
  await toast(page).getByRole("button", { name: "Deshacer" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Diseño 1 (copia)" })).toBeVisible();
});

test("a share link carries the style, never the content unless asked", async ({
  page,
  context,
  baseURL,
}) => {
  const seen = watch(page, baseURL);
  await page.goto("/");
  await openPart(page, "Avanzado");
  await page.getByText("Recordar mi contenido en este dispositivo").click();
  await page.getByRole("radiogroup", { name: "Tipo de contenido" }).getByText("WiFi").click();
  await page.getByRole("textbox", { name: "Nombre de la red" }).fill("Casa");
  await page.getByRole("textbox", { name: "Contraseña" }).fill("secreto123");
  await pickTemplate(page, "Todo puntos");
  await expect.poll(() => moduleShape(page)).toBe("dots");

  await page.goto("/#/saved");
  await page.getByRole("button", { name: "Compartir el diseño actual" }).click();
  const field = page.getByRole("textbox", { name: "Enlace del diseño" });
  await expect(field).toHaveValue(/#d=/);
  const styleOnly = await field.inputValue();
  await page.getByText("Incluir el contenido").click();
  await expect(page.getByText("Quien tenga el enlace verá tu contenido.")).toBeVisible();
  await expect(field).not.toHaveValue(styleOnly);
  const withContent = await field.inputValue();

  const other = await context.browser()?.newContext({ locale: "es-PE" });
  if (!other) throw new Error("No browser");
  const recipient = await other.newPage();
  const recipientSeen = watch(recipient, baseURL);
  await recipient.goto(styleOnly);
  await expect(arrival(recipient)).toContainText("Diseño cargado desde el enlace.");
  await expect.poll(() => moduleShape(recipient)).toBe("dots");
  await expect(recipient.getByRole("textbox", { name: "Enlace" })).toHaveValue("");
  await expect(
    recipient.getByRole("img", { name: "Muestra del diseño con un enlace de ejemplo" }),
  ).toBeVisible();
  await expect(recipient.getByRole("button", { name: /^Descargar PNG/ })).toBeDisabled();
  await recipient.getByRole("textbox", { name: "Enlace" }).fill("ejemplo.com");
  await expect(recipient.getByRole("button", { name: /^Descargar PNG/ })).toBeEnabled();
  await expect(arrival(recipient)).toBeVisible();

  await recipient.goto(withContent);
  await expect(
    recipient.getByRole("heading", { level: 1, name: "Abrir diseño compartido" }),
  ).toBeVisible();
  await expect(recipient.getByText("Tipo: WiFi")).toBeVisible();
  await expect(recipient.locator(".share-review__fields")).not.toContainText("secreto123");
  await recipient.getByRole("button", { name: "Abrir con el contenido" }).click();
  await expect(recipient.getByRole("textbox", { name: "Nombre de la red" })).toHaveValue("Casa");
  await expect(recipient.getByRole("textbox", { name: "Contraseña" })).toHaveValue("");
  await arrival(recipient).getByRole("button", { name: "Deshacer" }).click();
  await expect(recipient.getByRole("textbox", { name: "Enlace" })).toHaveValue("ejemplo.com");

  await recipient.goto("/#d=bm90LWEtZGVzaWdu");
  await expect(toast(recipient).filter({ hasText: "Este enlace" })).toBeVisible();
  await expect(
    recipient.getByRole("heading", { level: 1, name: "Crea tu código QR" }),
  ).toBeVisible();

  expect([...seen.errors, ...recipientSeen.errors]).toEqual([]);
  expect([...seen.foreign, ...recipientSeen.foreign]).toEqual([]);
  await other.close();
});

test("remembered payment content is never offered in a share link", async ({ page }) => {
  const emv =
    "00020101021126360014com.example.pay0114+5199999999995204000053036045802PE5909Comercio16004Lima6304";
  await page.goto("/#/saved");
  await page.evaluate((text) => {
    localStorage.setItem("quiet-render:remember-content", "yes");
    localStorage.setItem(
      "quiet-render:last-content",
      JSON.stringify({ type: "text", drafts: { text: { text } } }),
    );
  }, emv);
  await page.reload();
  await page.getByRole("button", { name: "Compartir el diseño actual" }).click();
  await expect(page.getByRole("switch", { name: "Incluir el contenido" })).toBeDisabled();
  await expect(page.getByText(/no se puede incluir/)).toBeVisible();
  await expect(page.getByText("Quien tenga el enlace verá tu contenido.")).toHaveCount(0);
});

test("an undo toast waits while focused and hands focus back when it closes", async ({ page }) => {
  await page.clock.install();
  await page.goto("/#/saved");
  await page.getByRole("button", { name: "Guardar el diseño actual" }).click();
  await page.getByRole("button", { name: "Guardar diseño", exact: true }).click();
  await page.getByRole("button", { name: "Más acciones para Diseño 1" }).click();
  await page.getByRole("menuitem", { name: "Eliminar" }).click();
  const undo = toast(page).getByRole("button", { name: "Deshacer" });
  await expect(undo).toBeVisible();

  await page.keyboard.press("F8");
  await expect(undo).toBeFocused();
  await page.clock.runFor(60_000);
  await expect(undo).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(toast(page)).toHaveCount(0);
  expect(await page.evaluate(() => document.activeElement?.tagName)).not.toBe("BODY");
});
