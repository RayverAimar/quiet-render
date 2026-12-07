import { deflateSync } from "node:zlib";
import { expect, test } from "@playwright/test";

test.use({ locale: "es-PE" });

function shareLink(content: { type: string; draft: Record<string, string> }): string {
  const json = JSON.stringify({ v: 1, design: { v: 1 }, content });
  return `/#d=${deflateSync(json).toString("base64url")}`;
}

const REVERSED = {
  type: "text",
  draft: { text: "Pago seguro: \u202etxt.exe\u202c visita bcp.com.pe" },
};

const PAYMENT =
  "00020101021126360014com.example.pay0114+5199999999995204000053036045802PE5909Comercio16004Lima6304";

const HOSTILE = [
  {
    name: "a text that reverses its direction",
    content: REVERSED,
    notice: /invierte la dirección del texto \(U\+202E\)/,
  },
  {
    name: "a javascript: link",
    content: { type: "url", draft: { url: "javascript:alert(document.domain)" } },
    notice: /puede ejecutar código/,
  },
  {
    name: "a payment code",
    content: { type: "text", draft: { text: PAYMENT } },
    notice: /es un pago/,
  },
];

for (const { name, content, notice } of HOSTILE) {
  test(`a shared link with ${name} offers only the design`, async ({ page }) => {
    await page.goto(shareLink(content));
    await expect(page.getByRole("heading", { name: "Contenido del enlace" })).toBeVisible();
    await expect(page.getByText(notice)).toBeVisible();
    await expect(page.getByRole("button", { name: "Abrir con el contenido" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Abrir solo el diseño" })).toBeVisible();
  });
}

test("a payment code in a shared link is never shown back", async ({ page }) => {
  await page.goto(shareLink({ type: "text", draft: { text: PAYMENT } }));
  await expect(page.getByText(/es un pago/)).toHaveCount(1);
  await expect(page.getByText(/Esto es un código de pago/)).toHaveCount(0);
  await expect(page.locator("main")).not.toContainText("000201");
});

test("hidden characters in shared content show as markers", async ({ page }) => {
  await page.goto(shareLink(REVERSED));
  await expect(page.locator(".share-review__field dd")).toContainText("U+202Etxt.exeU+202C");
});
