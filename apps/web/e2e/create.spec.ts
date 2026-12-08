import { readFile } from "node:fs/promises";
import { type Download, expect, type Page, test } from "@playwright/test";
import { pngDensity } from "../src/export/png";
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

async function exportOptions(page: Page): Promise<void> {
  const options = page.getByRole("button", { name: /^Tamaño y formato/ });
  if ((await options.getAttribute("aria-expanded")) !== "true") await options.click();
}

function asFormat(page: Page, format: "PNG" | "SVG" | "PDF"): () => Promise<void> {
  return async () => {
    await exportOptions(page);
    await page.getByRole("radiogroup", { name: "Formato" }).getByText(format).click();
    await page.getByRole("button", { name: new RegExp(`^Descargar ${format}`) }).click();
  };
}

async function openPart(page: Page, part: string): Promise<void> {
  await page.getByRole("button", { name: new RegExp(`^${part}`) }).click();
}

async function pickType(page: Page, name: string): Promise<void> {
  const chips = page.getByRole("radiogroup", { name: "Tipo de contenido" });
  await expect(chips).toBeVisible();
  const chip = chips.getByText(name, { exact: true });
  if ((await chip.count()) > 0) {
    await chip.click();
    return;
  }
  await page.getByRole("combobox", { name: "Más tipos de contenido" }).click();
  await page.getByRole("option", { name }).click();
}

test("a link downloads as PNG, SVG and PDF, and every file scans back to it", async ({
  page,
  baseURL,
}) => {
  const seen = watch(page, baseURL);
  await page.goto("/");
  await typeLink(page);
  const verdict = page.getByRole("button", { name: "Escanea bien" });
  await expect(verdict).toBeVisible();
  await expect(page.getByRole("button", { name: /^Seguro desde [\d.,]+ (cm|px)$/ })).toBeVisible();
  await verdict.click();
  await expect(page.getByText(/Pasó \d+ de \d+ pruebas de laboratorio/)).toBeVisible();
  await page.getByRole("button", { name: "Cerrar" }).click();

  const [pngFile, png] = await saved(page, () =>
    page.getByRole("button", { name: /^Descargar PNG/ }).click(),
  );
  expect(pngFile.suggestedFilename()).toBe("ejemplo-com-carta-1024px.png");
  expect(png.readUInt32BE(16)).toBe(1024);
  expect(pngDensity(png)).toBeCloseTo(300, 0);
  expect(await decodePng(png)).toBe(LINK);

  const [svgFile, svg] = await saved(page, asFormat(page, "SVG"));
  expect(svgFile.suggestedFilename()).toBe("ejemplo-com-carta-1024px.svg");
  const [, again] = await saved(page, asFormat(page, "SVG"));
  expect(again.equals(svg)).toBe(true);
  expect(svg.toString()).not.toMatch(/<script|<foreignObject|href="http/);
  expect(await decodePng(await svgToPng(page, svg.toString(), 600))).toBe(LINK);

  const [pdfFile, pdf] = await saved(page, asFormat(page, "PDF"));
  expect(pdfFile.suggestedFilename()).toBe("ejemplo-com-carta-1024px.pdf");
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
  await exportOptions(page);
  await page.getByRole("radiogroup", { name: "Unidad" }).getByText("Centímetros").click();
  await page.getByLabel("Ancho (cm)").fill("4");
  await expect(
    page.getByText(/^A 4\scm: se escanea bien ✓ · seguro desde [\d.,]+\scm$/),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Escanea bien" })).toBeVisible();

  const [, png] = await saved(page, () =>
    page.getByRole("button", { name: /^Descargar PNG/ }).click(),
  );
  const width = png.readUInt32BE(16);
  expect(width).toBe(472);
  expect((width / (pngDensity(png) ?? 0)) * 2.54).toBeCloseTo(4, 2);

  await page.getByRole("radiogroup", { name: "Formato" }).getByText("PDF").click();
  await page.getByLabel("Margen (mm)").fill("0");
  const [, pdf] = await saved(page, () =>
    page.getByRole("button", { name: /^Descargar PDF/ }).click(),
  );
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
  await openPart(page, "Logo");
  await page
    .getByLabel("Subir logo", { exact: true })
    .setInputFiles({ name: "logo.svg", mimeType: "image/svg+xml", buffer: Buffer.from(LOGO_SVG) });

  const size = page.getByRole("slider", { name: "Tamaño" });
  await expect(size).toBeVisible();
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
  await openPart(page, "Avanzado");
  await expect(page.getByText("Este código usa el nivel H.")).toBeVisible();

  const [, png] = await saved(page, () =>
    page.getByRole("button", { name: /^Descargar PNG/ }).click(),
  );
  expect(await decodePng(png)).toBe(LINK);
  const [, svg] = await saved(page, asFormat(page, "SVG"));
  expect(svg.toString()).toContain('<image href="data:image/png;base64,');
  expect(svg.toString()).not.toContain("<rect");

  await page.reload();
  await openPart(page, "Logo");
  await expect(page.getByAltText("Tu logo")).toBeVisible();
  expect(seen.errors).toEqual([]);
  expect(seen.foreign).toEqual([]);
});

test("a payment code is refused in plain words and never shown back", async ({ page }) => {
  await page.goto("/");
  await pickType(page, "Texto");
  await page.getByRole("textbox", { name: "Texto" }).fill(EMV);

  await expect(page.getByRole("heading", { name: "No creamos códigos QR de pago" })).toBeVisible();
  await expect(page.locator(".create-preview")).toContainText(
    "Pide el QR oficial desde la app de tu banco o billetera.",
  );
  await expect(page.locator(".create-preview img")).toHaveCount(0);
  const download = page.getByRole("button", { name: /^Descargar PNG/ });
  await expect(download).toBeDisabled();
  await expect(download).toHaveAccessibleDescription("No creamos códigos QR de pago.");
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
  await pickType(page, "Ubicación");
  const place = page.getByRole("textbox", { name: "Enlace del mapa o coordenadas" });
  await place.fill("https://www.google.com/maps/place/Lima/@-12.0464,-77.0428,15z");
  await expect(page.getByRole("button", { name: /^Descargar PNG/ })).toBeEnabled();
  await page.getByText("O escribe la latitud y la longitud").click();
  await expect(page.getByRole("textbox", { name: "Latitud" })).toHaveValue("-12.0464");
  await expect(page.getByRole("textbox", { name: "Longitud" })).toHaveValue("-77.0428");
  await expect(page.getByRole("button", { name: /^Descargar PNG/ })).toBeEnabled();

  const longitude = page.getByRole("textbox", { name: "Longitud" });
  await longitude.fill("");
  await expect(page.getByText("Completa este campo.")).toHaveCount(0);
  await longitude.blur();
  await expect(page.getByText("Completa este campo.")).toBeVisible();

  // Numbers the link filled leave with it, so the code never points at the old place.
  await longitude.fill("-77.0428");
  await place.fill("Av. Larco 123");
  await expect(page.getByRole("textbox", { name: "Latitud" })).toHaveValue("");
  await expect(page.getByRole("button", { name: /^Descargar PNG/ })).toBeDisabled();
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
    page.getByText("Escanea bien, pero el enlace parece peligroso.", { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Escanea bien" })).toHaveCount(0);

  const download = page.getByRole("button", { name: /^Descargar PNG/ });
  await expect(download).toBeDisabled();
  await page.getByLabel(/Entiendo el riesgo/).check();
  await expect(download).toBeEnabled();

  await typeLink(page, "http://bcp-seguro.xyz/otra");
  await expect(download).toBeDisabled();

  await typeLink(page, "javascript:alert(1)");
  await expect(page.getByText(/No generamos un QR con él/)).toBeVisible();
  // Only the labelled sample stays on the stage: no code is made from the link.
  await expect(page.getByRole("img", { name: /^Código QR/ })).toHaveCount(0);
  await expect(
    page.getByRole("img", { name: "Muestra del diseño con un enlace de ejemplo" }),
  ).toBeVisible();
});

test("a design that fails the scan test says so beside Download, offers fixes and exports only anyway", async ({
  page,
}) => {
  await page.goto("/");
  await typeLink(page);
  await openPart(page, "Color");
  await page.getByRole("textbox", { name: "Color" }).first().fill("#eeeeee");
  const verdict = page.getByRole("button", { name: "Contraste bajo" });
  await expect(verdict).toBeVisible();

  await expect(
    page.getByText("Puede no leerse. Revisa los arreglos antes de descargar."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Ver cómo arreglarlo" }).click();
  await expect(
    page.getByRole("dialog").getByRole("button", { name: /Subir el contraste/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Cerrar" }).click();
  const [file] = await saved(page, () =>
    page.getByRole("button", { name: "Descargar de todos modos" }).click(),
  );
  expect(file.suggestedFilename()).toBe("ejemplo-com-carta-1024px.png");

  await verdict.click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /Subir el contraste/ })
    .click();
  await page.getByRole("button", { name: "Cerrar" }).click();
  await expect(page.getByRole("button", { name: "Escanea bien" })).toBeVisible();

  await page.getByRole("button", { name: "Deshacer", exact: true }).first().click();
  await expect(verdict).toBeVisible();
  await page.getByRole("button", { name: "Rehacer", exact: true }).first().click();
  await expect(page.getByRole("button", { name: "Escanea bien" })).toBeVisible();
});

test("the editor follows the language toggle", async ({ page }) => {
  await page.goto("/");
  await typeLink(page);
  await page.getByRole("radiogroup", { name: "Idioma" }).getByText("English").click();
  await expect(page.getByRole("button", { name: /^Download PNG/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Scans well" })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Safe from [\d.,]+ (cm|px)$/ })).toBeVisible();
  await expect(page.getByRole("radiogroup", { name: "Content type" })).toContainText("Link");
  await page.getByRole("combobox", { name: "More content types" }).click();
  await expect(page.getByRole("option", { name: "Location" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByText("Classic, as it comes")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Look: Classic/ })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Link" })).toHaveValue("ejemplo.com/carta");
});

test("a caption warns which characters its typeface lacks", async ({ page }) => {
  await page.goto("/");
  await typeLink(page);
  await openPart(page, "Marco");
  await page.getByRole("radiogroup", { name: "Estilo del marco" }).getByText("Texto abajo").click();
  const caption = page.getByRole("textbox", { name: "Texto en el código", exact: true });
  const warning = page.getByText(/La tipografía no tiene/);
  await expect(warning).toHaveCount(0);
  await caption.fill("Łódź 日本");
  await expect(warning).toHaveText(
    "La tipografía no tiene estos caracteres: Ł ź 日 本. Saldrán como «?» en el código.",
  );
  await caption.fill("Mesa 12");
  await expect(warning).toHaveCount(0);
});

test("at 320 px the bottom bar keeps every button on screen", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/");
  await typeLink(page);
  for (const name of [/^Estilo$/, /^Descargar PNG/, /^Tamaño y formato$/]) {
    await expect(page.getByRole("button", { name })).toBeInViewport({ ratio: 1 });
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
      await pickType(page, type);
      expect(await overflow(), type).toBe(0);
    }
    await typeLink(page);
    await expect(page.getByRole("button", { name: "Escanea bien" })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Descargar PNG/ })).toBeInViewport();
    expect(await overflow()).toBe(0);

    await page.getByRole("button", { name: "Estilo" }).click();
    const sheet = page.getByRole("dialog", { name: "Estilo" });
    for (const tab of ["Aspecto", "Color", "Ojos", "Logo", "Marco", "Avanzado"]) {
      await sheet.getByRole("tab", { name: tab }).click();
      await expect(sheet.getByRole("tabpanel")).toBeVisible();
      // The code stays in view above the sheet.
      await expect(sheet.getByRole("img", { name: /Código QR/ })).toBeInViewport();
      expect(await overflow(), tab).toBe(0);
    }
    await sheet.getByRole("tab", { name: "Aspecto" }).click();
    await sheet.getByRole("radiogroup", { name: "Plantillas" }).getByText("Todo puntos").click();
    await sheet.getByRole("button", { name: "Listo" }).click();
    await expect(page.getByRole("button", { name: "Escanea bien" })).toBeVisible();
    expect(await overflow()).toBe(0);

    await page.getByRole("button", { name: "Tamaño y formato" }).click();
    const exportSheet = page.getByRole("dialog", { name: "Tamaño y formato" });
    await expect(exportSheet.getByRole("button", { name: /^Descargar PNG/ })).toBeVisible();
    await exportSheet.getByRole("button", { name: "Listo" }).click();
  });
});

test("a link worth a second look never reads as a plain good scan", async ({ page }) => {
  await page.goto("/");
  await typeLink(page, "https://bit.ly/abc");
  await expect(page.getByRole("button", { name: "Enlace acortado" })).toBeVisible();
  await expect(
    page.getByText("Escanea bien, pero revisa el aviso del contenido.", { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Escanea bien" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Descargar PNG/ })).toBeEnabled();

  await typeLink(page, "http://192.168.0.1/login");
  await expect(page.getByRole("button", { name: "Enlace de red local" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Escanea bien" })).toHaveCount(0);

  await typeLink(page);
  await expect(page.getByRole("button", { name: "Escanea bien" })).toBeVisible();
});

test("the phone country list filters as you type and keeps its keys", async ({ page }) => {
  await page.goto("/");
  await pickType(page, "WhatsApp");
  const country = page.getByRole("combobox", { name: "País del teléfono" });
  await country.click();
  const filter = page.getByRole("combobox", { name: "Buscar país o código" });
  await expect(filter).toBeFocused();
  await filter.fill("espa");
  const list = page.getByRole("listbox", { name: "País del teléfono" });
  await expect(list.getByRole("option")).toHaveCount(1);
  await expect(page.getByRole("option", { name: "España (+34)" })).toHaveId(
    (await filter.getAttribute("aria-activedescendant")) ?? "",
  );
  await page.keyboard.press("Enter");
  await expect(country).toHaveText("España (+34)");
  await expect(country).toBeFocused();

  await page.keyboard.press("p");
  await expect(filter).toHaveValue("p");
  await filter.fill("zzz");
  await expect(list.getByText("Ningún país coincide.")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(country).toHaveAttribute("aria-expanded", "false");
  await expect(country).toHaveText("España (+34)");

  await country.click();
  await filter.fill("51");
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await expect(country).not.toHaveText("España (+34)");
  await expect(country).toHaveText(/\+\d*51\)/);
});

test("our own select works from the keyboard: arrows, Enter, Escape and typing", async ({
  page,
}) => {
  await page.goto("/");
  await pickType(page, "WiFi");
  const security = page.getByRole("combobox", { name: "Seguridad" });
  const password = page.getByRole("textbox", { name: "Contraseña" });
  await expect(security).toHaveText("WPA, WPA2 o WPA3");

  await security.focus();
  await page.keyboard.press("ArrowDown");
  await expect(security).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByRole("listbox", { name: "Seguridad" })).toBeVisible();
  await page.keyboard.press("End");
  await expect(page.getByRole("option", { name: "Sin contraseña" })).toHaveId(
    (await security.getAttribute("aria-activedescendant")) ?? "",
  );
  await page.keyboard.press("Escape");
  await expect(security).toHaveAttribute("aria-expanded", "false");
  await expect(security).toHaveText("WPA, WPA2 o WPA3");
  await expect(security).toBeFocused();

  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(security).toHaveText("WEP");
  await expect(password).toBeVisible();

  await page.keyboard.press("s");
  await page.keyboard.press("Enter");
  await expect(security).toHaveText("Sin contraseña");
  await expect(password).toHaveCount(0);

  await security.click();
  await page.getByRole("option", { name: "WEP" }).click();
  await expect(security).toHaveText("WEP");
  await expect(page.getByRole("listbox")).toBeHidden();
});

test("arrow keys walk the type chips without changing the form; Space chooses", async ({
  page,
}) => {
  await page.goto("/");
  const link = page.getByRole("radio", { name: "Enlace" });
  const wifi = page.getByRole("radio", { name: "WiFi" });
  await link.focus();
  await page.keyboard.press("ArrowRight");
  await expect(wifi).toBeFocused();
  await expect(link).toBeChecked();
  await page.keyboard.press("Space");
  await expect(wifi).toBeChecked();
  await expect(wifi).toBeFocused();
});

test("a phone sheet is a modal dialog that keeps focus inside and gives it back", async ({
  page,
}) => {
  await page.setViewportSize({ width: 393, height: 800 });
  await page.goto("/");
  const style = page.getByRole("button", { name: "Estilo", exact: true });
  await style.focus();
  await page.keyboard.press("Enter");
  const sheet = page.getByRole("dialog", { name: "Estilo" });
  await expect(sheet).toHaveAttribute("aria-modal", "true");
  await expect(sheet.getByRole("tab", { selected: true })).toBeFocused();
  for (let i = 0; i < 25; i++) await page.keyboard.press("Tab");
  await expect(sheet.locator(":focus")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(style).toBeFocused();
});
