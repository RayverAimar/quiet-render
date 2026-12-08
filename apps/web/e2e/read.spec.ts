import { readFile, writeFile } from "node:fs/promises";
import { expect, type Page, test } from "@playwright/test";
import { encodeText } from "@quiet-render/encoder";
import { layout, PRESETS, toSvg } from "@quiet-render/render";
import { svgToPng } from "./support/decode";
import { watch } from "./support/watch";

test.use({ locale: "es-PE" });

const EMV =
  "00020101021126360014com.example.pay0114+5199999999995204000053036045802PE5909Comercio16004Lima6304";

/** A QR code of `text` as a PNG file, drawn the way the app draws its exports. */
async function qrImage(page: Page, text: string, path: string): Promise<string> {
  const svg = toSvg(layout(encodeText(text), PRESETS.classic), { idPrefix: "qr", size: 600 });
  await writeFile(path, await svgToPng(page, svg, 600));
  return path;
}

async function upload(page: Page, path: string): Promise<void> {
  await page.getByLabel("Subir imagen").setInputFiles(path);
}

test("an uploaded QR shows its link and findings, and only opens after the full address", async ({
  page,
  baseURL,
}, testInfo) => {
  const seen = watch(page, baseURL);
  const link = "http://interbank-pe.top/login";
  const file = await qrImage(page, link, testInfo.outputPath("link.png"));
  await page.goto("/#/read");
  await upload(page, file);

  await expect(page.getByRole("heading", { level: 2, name: "Abre un enlace" })).toBeFocused();
  await expect(page.getByText("No confíes en él")).toBeVisible();
  await expect(page.getByRole("region", { name: "Contenido" }).getByText(link)).toBeVisible();
  // One headline, the most serious finding; the others wait behind "¿Por qué?".
  await expect(
    page.getByText("El dominio imita a Interbank, pero no es su sitio oficial."),
  ).toBeVisible();
  await expect(page.getByText(/^Los dominios \.top se usan mucho/)).toBeHidden();
  await page.getByText("¿Por qué?").click();
  await expect(page.getByText(/^Los dominios \.top se usan mucho/)).toBeVisible();

  await page.getByRole("button", { name: "Abrir enlace" }).click();
  const dialog = page.getByRole("dialog", { name: "¿Abrir este enlace?" });
  await expect(dialog.getByText("interbank-pe.top", { exact: true })).toBeVisible();
  await expect(dialog.getByText(link)).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Abrir de todos modos" })).toBeVisible();
  await dialog.getByRole("button", { name: "Cancelar" }).click();
  await expect(dialog).toBeHidden();

  await page.getByRole("button", { name: "Leer otro" }).click();
  await expect(page.getByRole("button", { name: "Subir imagen" })).toBeFocused();
  expect(seen.errors).toEqual([]);
  expect(seen.foreign).toEqual([]);
});

test("a lookalike link inside a contact is flagged and not offered to open", async ({
  page,
}, testInfo) => {
  const vcard =
    "BEGIN:VCARD\r\nVERSION:3.0\r\nFN:Ana Pérez\r\nURL:https://bcp-pe.xyz/login\r\nEND:VCARD";
  await page.goto("/#/read");
  await upload(page, await qrImage(page, vcard, testInfo.outputPath("vcard.png")));

  await expect(page.getByRole("heading", { level: 2, name: "Guarda un contacto" })).toBeFocused();
  await expect(page.getByText("No confíes en él")).toBeVisible();
  await expect(
    page.getByText("El dominio imita a BCP, pero no es su sitio oficial. Enlace: bcp-pe.xyz"),
  ).toBeVisible();
  await expect(page.getByText("Sin señales de riesgo")).toBeHidden();
  await expect(page.getByRole("button", { name: "Abrir enlace" })).toBeHidden();
});

test("a pasted Wi-Fi QR goes to the editor with its network filled in", async ({
  page,
}, testInfo) => {
  const file = await qrImage(
    page,
    "WIFI:T:WPA;S:Casa Lima;P:secreto123;;",
    testInfo.outputPath("wifi.png"),
  );
  await page.goto("/#/read");
  await expect(page.getByRole("button", { name: "Subir imagen" })).toBeVisible();
  const bytes = await readFile(file);
  await page.evaluate((base64) => {
    const binary = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
    const data = new DataTransfer();
    data.items.add(new File([binary], "wifi.png", { type: "image/png" }));
    document.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data }));
  }, bytes.toString("base64"));

  await expect(
    page.getByRole("heading", { level: 2, name: "Conecta a una red WiFi" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Usar en el editor" }).click();
  await expect(page).toHaveURL(/#\/$/);
  await expect(page.getByLabel("Nombre de la red")).toHaveValue("Casa Lima");
});

test("a payment QR is not shown back: it points to the bank's own app", async ({
  page,
}, testInfo) => {
  const file = await qrImage(page, EMV, testInfo.outputPath("pay.png"));
  await page.goto("/#/read");
  await upload(page, file);
  await expect(page.getByRole("heading", { level: 2, name: "Es un código de pago" })).toBeVisible();
  await expect(page.getByText(/Págalo solo desde la app de tu banco/)).toBeVisible();
  await expect(page.getByText("Comercio")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Usar en el editor" })).toHaveCount(0);
});

test("an image without a code, or a file that is no image, says so", async ({ page }, testInfo) => {
  const path = testInfo.outputPath("blank.png");
  await writeFile(
    path,
    await svgToPng(
      page,
      '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="#fff"/></svg>',
      40,
    ),
  );
  await page.goto("/#/read");
  await upload(page, path);
  await expect(page.getByText(/No encontramos un código QR en esa imagen/)).toBeVisible();
  const notes = testInfo.outputPath("notes.txt");
  await writeFile(notes, "hola");
  await upload(page, notes);
  await expect(page.getByText(/Ese archivo no es una imagen/)).toBeVisible();
});

test("a QR whose text reads like an internal state is still shown as text", async ({
  page,
}, testInfo) => {
  const file = await qrImage(page, "not_an_image", testInfo.outputPath("state.png"));
  await page.goto("/#/read");
  await upload(page, file);
  await expect(
    page.getByRole("region", { name: "Contenido" }).getByText("not_an_image"),
  ).toBeVisible();
});
