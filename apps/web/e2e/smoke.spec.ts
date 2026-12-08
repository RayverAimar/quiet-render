import { expect, test } from "@playwright/test";
import { watch } from "./support/watch";

test.use({ locale: "es-PE" });

test("every section opens from the navigation, and the language and theme switch", async ({
  page,
  baseURL,
}) => {
  const seen = watch(page, baseURL);
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Secciones" });
  for (const [link, heading] of [
    ["Mis diseños", "Mis diseños"],
    ["Por lotes", "Generar varios desde CSV"],
    ["Leer", "¿Qué hace este QR?"],
    ["Privacidad", "Privacidad y cómo funciona"],
  ] as const) {
    await nav.getByRole("link", { name: link }).click();
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeFocused();
    await expect(page).toHaveTitle(`${heading} · Quiet Render`);
  }

  await page.getByRole("radiogroup", { name: "Idioma" }).getByText("English").click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Privacy and how it works" }),
  ).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");

  await page.getByRole("button", { name: "Use dark theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(
    page.getByRole("heading", { level: 1, name: "Privacy and how it works" }),
  ).toBeVisible();

  await page.goto("/#/nowhere");
  await expect(
    page.getByRole("heading", { level: 1, name: "This page doesn't exist" }),
  ).toBeVisible();
  expect(seen.errors).toEqual([]);
  expect(seen.foreign).toEqual([]);
});

test("the editor saves and shares, and the batch and the reader are one tap away", async ({
  page,
  baseURL,
}) => {
  const seen = watch(page, baseURL);
  await page.goto("/");
  await page.getByRole("textbox", { name: "Enlace" }).fill("ejemplo.com/carta");
  await page.getByRole("button", { name: "Guardar en Mis diseños" }).click();
  await page.getByRole("textbox", { name: "Nombre" }).fill("Diseño 1");
  await page.getByRole("button", { name: "Guardar diseño", exact: true }).click();
  const toast = page.locator(".ui-toast").filter({ hasText: "Guardado como «Diseño 1»." });
  await toast.getByRole("button", { name: "Ver en Mis diseños" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Diseño 1" })).toBeVisible();

  await page
    .getByRole("navigation", { name: "Secciones" })
    .getByRole("link", { name: "Crear" })
    .click();
  await page.getByRole("textbox", { name: "Enlace", exact: true }).fill("ejemplo.com/carta");
  await page.getByRole("button", { name: "Compartir diseño" }).click();
  const dialog = page.getByRole("dialog", { name: "Compartir diseño" });
  const link = dialog.getByRole("textbox", { name: "Enlace del diseño" });
  await expect(link).toHaveValue(/#d=/);
  const styleOnly = await link.inputValue();
  await dialog.getByRole("switch", { name: "Incluir el contenido" }).click();
  await expect(link).not.toHaveValue(styleOnly);
  await dialog.getByRole("button", { name: "Cerrar" }).click();

  for (const [link, heading] of [
    ["Por lotes", "Generar varios desde CSV"],
    ["Leer", "¿Qué hace este QR?"],
  ] as const) {
    await page.goto("/#/");
    await page
      .getByRole("navigation", { name: "Secciones" })
      .getByRole("link", { name: link })
      .click();
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
  }
  expect(seen.errors).toEqual([]);
  expect(seen.foreign).toEqual([]);
});

test("on a phone the sections sit behind one menu", async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 });
  await page.goto("/");
  await page.getByRole("button", { name: "Menú" }).click();
  const menu = page.getByRole("dialog", { name: "Menú" });
  await menu.getByRole("link", { name: "Privacidad" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Privacidad y cómo funciona" }),
  ).toBeVisible();
  await expect(menu).toBeHidden();
});

test("a share fragment opens the Create page", async ({ page }) => {
  await page.goto("/#d=eJyrVkrLz1eyUkpKLFKqBQAdegQ0");
  await expect(page.getByRole("heading", { level: 1, name: "Crea tu código QR" })).toBeVisible();
});

test("the app keeps working offline after the first visit", async ({ page, context }) => {
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.goto("/#/about");
  await expect(
    page.getByText("Listo: este navegador ya la guardó y funciona sin internet."),
  ).toBeVisible();
  await page.goto("/#/");

  await context.setOffline(true);
  await page.reload();
  await page.getByRole("textbox", { name: "Enlace" }).fill("ejemplo.com/carta");
  await expect(page.getByRole("button", { name: "Escanea bien" })).toBeVisible();
  await page
    .getByRole("navigation", { name: "Secciones" })
    .getByRole("link", { name: "Privacidad" })
    .click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Privacidad y cómo funciona");
});

test("the served policy forbids inline code and other origins", async ({ page }) => {
  const response = await page.goto("/");
  const header = response?.headers()["content-security-policy"] ?? "";
  const meta = await page
    .locator('meta[http-equiv="Content-Security-Policy"]')
    .getAttribute("content");
  for (const policy of [header, meta ?? ""]) {
    expect(policy).toContain("default-src 'self'");
    expect(policy).toContain("script-src 'self' 'wasm-unsafe-eval'");
    expect(policy).toContain("style-src 'self'");
    expect(policy).not.toContain("'unsafe-inline'");
  }
});
