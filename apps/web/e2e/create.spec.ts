import { readFile } from "node:fs/promises";
import { type Download, expect, type Page, test } from "@playwright/test";
import { pngDensity } from "../src/features/create/export/png";
import { decodePng, renderPdf, svgToPng } from "./support/decode";
import { watch } from "./support/watch";

test.use({ locale: "es-PE" });

const LINK = "https://ejemplo.com/carta";
const EMV =
  "00020101021126360014com.example.pay0114+5199999999995204000053036045802PE5909Comercio16004Lima6304";
const LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="#b3261e"/><circle cx="32" cy="32" r="14" fill="#fff"/></svg>`;

async function typeLink(page: Page, link = "ejemplo.com/carta"): Promise<void> {
  await page.getByRole("textbox", { name: "Enlace" }).fill(link);
}

async function saved(page: Page, start: () => Promise<void>): Promise<[Download, Buffer]> {
  const [download] = await Promise.all([page.waitForEvent("download"), start()]);
  return [download, await readFile(await download.path())];
}

function fromMenu(page: Page, item: string): () => Promise<void> {
  return async () => {
    await page.getByRole("button", { name: "Más formatos" }).click();
    await page.getByRole("menuitem", { name: item }).click();
  };
}

test("a link downloads as PNG, SVG and PDF, and every file scans back to it", async ({
  page,
  baseURL,
}) => {
  const seen = watch(page, baseURL);
  await page.goto("/");
  await typeLink(page);
  await expect(page.getByRole("button", { name: "Escanea bien" })).toBeVisible();
  await expect(page.getByText(/Pasó \d+ de \d+ pruebas de laboratorio/)).toBeVisible();
  await expect(page.getByText(/Se imprime desde \d+(\.\d+)? cm de lado/)).toBeVisible();

  const [pngFile, png] = await saved(page, () =>
    page.getByRole("button", { name: "Descargar PNG" }).click(),
  );
  expect(pngFile.suggestedFilename()).toBe("ejemplo-com-carta.png");
  expect(png.readUInt32BE(16)).toBe(1024);
  expect(pngDensity(png)).toBeCloseTo(300, 0);
  expect(await decodePng(png)).toBe(LINK);

  const [svgFile, svg] = await saved(page, fromMenu(page, "Descargar SVG"));
  expect(svgFile.suggestedFilename()).toBe("ejemplo-com-carta.svg");
  const [, again] = await saved(page, fromMenu(page, "Descargar SVG"));
  expect(again.equals(svg)).toBe(true);
  expect(svg.toString()).not.toMatch(/<script|<foreignObject|href="http/);
  expect(await decodePng(await svgToPng(page, svg.toString(), 600))).toBe(LINK);

  const [pdfFile, pdf] = await saved(page, fromMenu(page, "Descargar PDF"));
  expect(pdfFile.suggestedFilename()).toBe("ejemplo-com-carta.pdf");
  expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
  expect(pdf.toString("latin1")).not.toContain("/Subtype /Image");
  const rendered = await renderPdf(page, pdf);
  // 1024 px at 300 DPI is 86.7 mm, plus a 5 mm margin on each side.
  const sidePt = ((1024 / 300) * 25.4 + 10) * (72 / 25.4);
  expect(rendered.pages).toBe(1);
  expect(rendered.widthPt).toBeCloseTo(sidePt, 0);
  expect(rendered.heightPt).toBeCloseTo(sidePt, 0);
  expect(await decodePng(rendered.png)).toBe(LINK);

  expect(seen.errors).toEqual([]);
  expect(seen.foreign).toEqual([]);
});

test("a print size in centimetres is written into the PNG and the PDF page", async ({ page }) => {
  await page.goto("/");
  await typeLink(page);
  await page.getByRole("tab", { name: "Avanzado" }).click();
  await page.getByRole("radiogroup", { name: "Unidad" }).getByText("Centímetros").click();
  await page.getByLabel("Ancho impreso en cm").fill("4");
  await page.getByLabel("Margen del PDF en mm").fill("0");
  await expect(page.getByRole("button", { name: "Escanea bien" })).toBeVisible();

  const [, png] = await saved(page, () =>
    page.getByRole("button", { name: "Descargar PNG" }).click(),
  );
  const width = png.readUInt32BE(16);
  expect(width).toBe(472);
  expect((width / (pngDensity(png) ?? 0)) * 2.54).toBeCloseTo(4, 2);

  const [, pdf] = await saved(page, fromMenu(page, "Descargar PDF"));
  const rendered = await renderPdf(page, pdf);
  expect((rendered.widthPt / 72) * 2.54).toBeCloseTo(4, 2);
  expect(await decodePng(rendered.png)).toBe(LINK);
});

test("an uploaded logo is re-encoded, stays within the budget and the code still scans", async ({
  page,
  baseURL,
}) => {
  const seen = watch(page, baseURL);
  await page.goto("/");
  await typeLink(page);
  await page.getByRole("tab", { name: "Logo" }).click();
  await page
    .getByLabel("Subir logo", { exact: true })
    .setInputFiles({ name: "logo.svg", mimeType: "image/svg+xml", buffer: Buffer.from(LOGO_SVG) });

  const size = page.getByRole("slider", { name: "Tamaño" });
  await expect(size).toBeVisible();
  await expect(
    page.locator(".create-spec__row").filter({ hasText: "Corrección de errores" }),
  ).toContainText("H");
  await expect(page.getByRole("button", { name: /Escanea bien|Puede fallar/ })).toBeVisible();
  expect(Number(await size.inputValue())).toBeLessThanOrEqual(
    Number(await size.getAttribute("max")),
  );
  await expect(page.getByText(/El logo tapa más/)).toHaveCount(0);

  await size.fill(String(await size.getAttribute("max")));
  await expect(page.getByRole("button", { name: /Escanea bien|Puede fallar/ })).toBeVisible();

  const storedDesign = () =>
    page.evaluate(() => localStorage.getItem("quiet-render:last-design") ?? "{}");
  await expect
    .poll(async () => JSON.parse(await storedDesign()).logo?.uri)
    .toMatch(/^data:image\/png;base64,/);
  expect(await storedDesign()).not.toContain("ejemplo.com");

  const [, png] = await saved(page, () =>
    page.getByRole("button", { name: "Descargar PNG" }).click(),
  );
  expect(await decodePng(png)).toBe(LINK);
  const [, svg] = await saved(page, fromMenu(page, "Descargar SVG"));
  expect(svg.toString()).toContain('<image href="data:image/png;base64,');
  expect(svg.toString()).not.toContain("<rect");

  await page.reload();
  await expect(page.getByRole("tab", { name: "Logo" })).toBeVisible();
  await page.getByRole("tab", { name: "Logo" }).click();
  await expect(page.getByAltText("Tu logo")).toBeVisible();
  expect(seen.errors).toEqual([]);
  expect(seen.foreign).toEqual([]);
});

test("a payment code is refused in plain words and never shown back", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("radiogroup", { name: "Tipo de contenido" }).getByText("Texto").click();
  await page.getByRole("textbox", { name: "Texto" }).fill(EMV);

  await expect(page.getByRole("heading", { name: "No creamos códigos QR de pago" })).toBeVisible();
  await expect(page.getByText("No hay código que mostrar.")).toBeVisible();
  await expect(page.locator(".create-preview img")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Descargar PNG" })).toBeDisabled();
  const shown = await page.evaluate(() => {
    const copy = document.body.cloneNode(true) as HTMLElement;
    for (const field of copy.querySelectorAll("textarea, input")) field.remove();
    return copy.outerHTML;
  });
  expect(shown).not.toContain("000201");
});

test("a pasted map link fills the coordinates, and an empty field waits for the person to leave it", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("radiogroup", { name: "Tipo de contenido" }).getByText("Ubicación").click();
  const place = page.getByRole("textbox", { name: "Enlace del mapa o coordenadas" });
  await place.fill("https://www.google.com/maps/place/Lima/@-12.0464,-77.0428,15z");
  await expect(page.getByRole("textbox", { name: "Latitud" })).toHaveValue("-12.0464");
  await expect(page.getByRole("textbox", { name: "Longitud" })).toHaveValue("-77.0428");
  await expect(page.getByRole("button", { name: "Descargar PNG" })).toBeEnabled();

  const longitude = page.getByRole("textbox", { name: "Longitud" });
  await longitude.fill("");
  await expect(page.getByText("Completa este campo.")).toHaveCount(0);
  await longitude.blur();
  await expect(page.getByText("Completa este campo.")).toBeVisible();
});

test("a risky link is flagged beside the field and needs an explicit yes to export", async ({
  page,
}) => {
  await page.goto("/");
  await typeLink(page, "http://bcp-seguro.xyz/login");
  await expect(
    page.getByText("El dominio imita a BCP, pero no es su sitio oficial."),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Enlace peligroso" })).toBeVisible();
  await expect(
    page.getByText("Se puede leer, pero el enlace parece peligroso.", { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Escanea bien" })).toHaveCount(0);

  const download = page.getByRole("button", { name: "Descargar PNG" });
  await expect(download).toBeDisabled();
  await page.getByLabel(/Entiendo el riesgo/).check();
  await expect(download).toBeEnabled();

  await typeLink(page, "http://bcp-seguro.xyz/otra");
  await expect(download).toBeDisabled();

  await typeLink(page, "javascript:alert(1)");
  await expect(page.getByText(/No generamos un QR con él/)).toBeVisible();
  await expect(page.locator(".create-preview img")).toHaveCount(0);
});

test("a design that fails the scan test offers one-tap fixes and a second tap to export", async ({
  page,
}) => {
  await page.goto("/");
  await typeLink(page);
  await page.getByRole("tab", { name: "Colores" }).click();
  await page.getByRole("textbox", { name: "Color" }).first().fill("#eeeeee");
  const verdict = page.getByRole("button", { name: "No se puede leer" });
  await expect(verdict).toBeVisible();

  await page.getByRole("button", { name: "Descargar PNG" }).click();
  await expect(page.getByText(/El archivo no pasó la prueba de lectura/)).toBeVisible();
  await page.getByRole("button", { name: "Ver cómo arreglarlo" }).click();
  await expect(page.getByText(/resultado del archivo que ibas a descargar/)).toBeVisible();
  await page.getByRole("button", { name: "Cerrar" }).click();
  const [file] = await saved(page, () =>
    page.getByRole("button", { name: "Descargar de todos modos" }).click(),
  );
  expect(file.suggestedFilename()).toBe("ejemplo-com-carta.png");

  await verdict.click();
  await page.getByRole("button", { name: /Subir el contraste/ }).click();
  await page.getByRole("button", { name: "Cerrar" }).click();
  await expect(page.getByRole("button", { name: "Escanea bien" })).toBeVisible();

  await page.getByRole("button", { name: "Deshacer" }).click();
  await expect(verdict).toBeVisible();
  await page.getByRole("button", { name: "Rehacer" }).click();
  await expect(page.getByRole("button", { name: "Escanea bien" })).toBeVisible();
});

test("the editor follows the language toggle", async ({ page }) => {
  await page.goto("/");
  await typeLink(page);
  await page.getByRole("radiogroup", { name: "Idioma" }).getByText("EN").click();
  await expect(page.getByRole("button", { name: "Download PNG" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Scans well" })).toBeVisible();
  await expect(page.getByText(/Passed \d+ of \d+ lab tests/)).toBeVisible();
  await expect(page.getByRole("radiogroup", { name: "Content type" })).toContainText("Location");
  await expect(page.getByRole("tab", { name: "Templates" })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Link" })).toHaveValue("ejemplo.com/carta");
});

test("a caption warns which characters its typeface lacks", async ({ page }) => {
  await page.goto("/");
  await typeLink(page);
  await page.getByRole("tab", { name: "Marco" }).click();
  await page.getByRole("radiogroup", { name: "Estilo del marco" }).getByText("Texto abajo").click();
  const caption = page.getByRole("textbox", { name: "Texto", exact: true });
  const warning = page.getByText(/La tipografía no tiene/);
  await expect(warning).toHaveCount(0);
  await caption.fill("Łódź 日本");
  await expect(warning).toHaveText(
    "La tipografía no tiene estos caracteres: Ł ź 日 本. Saldrán como «?» en el código.",
  );
  await caption.fill("Mesa 12");
  await expect(warning).toHaveCount(0);
});

test("at 320 px the export dock keeps every button on screen", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/");
  await typeLink(page);
  for (const name of ["Personalizar", "Descargar PNG", "Más formatos"]) {
    await expect(page.getByRole("button", { name, exact: true })).toBeInViewport({ ratio: 1 });
  }
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 393, height: 852 }, hasTouch: true });

  test("no screen of the editor scrolls sideways", async ({ page }) => {
    const overflow = () =>
      page.evaluate(() => {
        const { scrollWidth, clientWidth } = document.documentElement;
        return scrollWidth - clientWidth;
      });
    await page.goto("/");
    for (const type of ["WiFi", "Contacto", "Evento", "Enlace"]) {
      await page.getByRole("radiogroup", { name: "Tipo de contenido" }).getByText(type).click();
      expect(await overflow(), type).toBe(0);
    }
    await typeLink(page);
    await expect(page.getByRole("button", { name: "Escanea bien" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Descargar PNG" })).toBeInViewport();
    expect(await overflow()).toBe(0);

    await page.getByRole("button", { name: "Personalizar" }).click();
    for (const tab of ["Plantillas", "Colores", "Formas", "Logo", "Marco", "Avanzado"]) {
      await page.getByRole("tab", { name: tab }).click();
      await expect(page.getByRole("tabpanel")).toBeVisible();
      expect(await overflow(), tab).toBe(0);
    }
    await page.getByRole("tab", { name: "Plantillas" }).click();
    await page.getByRole("radiogroup", { name: "Plantillas" }).getByText("Puntos").click();
    await page.getByRole("button", { name: "Cerrar" }).click();
    await expect(page.getByRole("button", { name: "Escanea bien" })).toBeVisible();
    expect(await overflow()).toBe(0);
  });
});
