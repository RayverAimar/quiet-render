import { expect, type Page, test } from "@playwright/test";
import { watch } from "./support/watch";

test.use({ locale: "es-PE" });

async function openDisplay(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Mostrar para escanear con otro teléfono" }).click();
  await expect(page.getByRole("dialog", { name: "Escanéalo con otro teléfono" })).toBeVisible();
}

test("display mode shows the code full screen and closes on Escape, a tap and its button", async ({
  page,
  baseURL,
}) => {
  const seen = watch(page, baseURL);
  await page.goto("/");
  const show = page.getByRole("button", { name: "Mostrar para escanear con otro teléfono" });
  await expect(show).toBeDisabled();

  await page.getByRole("textbox", { name: "Enlace" }).fill("ejemplo.com/carta");
  await expect(page.getByRole("button", { name: "Escanea bien" })).toBeVisible();
  await openDisplay(page);
  const display = page.getByRole("dialog", { name: "Escanéalo con otro teléfono" });
  await expect(display.getByRole("img", { name: /ejemplo\.com\/carta/ })).toBeVisible();
  await expect(display.getByText("Sube el brillo de esta pantalla al máximo.")).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.fullscreenElement?.tagName)).toBe("HTML");

  await page.keyboard.press("Escape");
  await expect(display).toBeHidden();
  await expect.poll(() => page.evaluate(() => document.fullscreenElement)).toBeNull();

  await openDisplay(page);
  await display.getByRole("img").click();
  await expect(display).toBeHidden();

  await openDisplay(page);
  await display
    .getByRole("button", { name: "Haz clic en la pantalla o pulsa Esc para salir." })
    .click();
  await expect(display).toBeHidden();
  await expect(show).toBeFocused();
  expect(seen.errors).toEqual([]);
  expect(seen.foreign).toEqual([]);
});
