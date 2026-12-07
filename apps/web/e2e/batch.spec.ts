import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { unzipSync } from "fflate";
import { decodePng, pdfText } from "./support/decode";
import { watch } from "./support/watch";

test.use({ locale: "es-PE" });

const ROWS = Array.from({ length: 20 }, (_, n) => `${n + 1},Mesa ${n + 1}`);

test("twenty pasted rows become a ZIP of PNG files that scan back to their links", async ({
  page,
  baseURL,
}) => {
  const seen = watch(page, baseURL);
  await page.goto("/#/batch");
  await page
    .getByRole("textbox", { name: "O pega las filas" })
    .fill(["numero,nombre", ...ROWS].join("\n"));
  await page.getByRole("button", { name: "Usar estas filas" }).click();

  await page
    .getByRole("radiogroup", { name: "Contenido desde" })
    .getByText("Una plantilla")
    .click();
  const template = page.getByRole("textbox", { name: "Plantilla" });
  await expect(template).toHaveValue("");
  await expect(
    page.getByText("Escribe tu plantilla para ver las filas.", { exact: false }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Generar ZIP" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Generar PDF de etiquetas" })).toBeDisabled();
  await template.fill("ejemplo.com/mesa/{{numero}}");
  await page
    .getByRole("combobox", { name: "Nombre de cada archivo" })
    .selectOption({ label: "nombre" });
  await expect(page.getByText("Las 20 filas están listas")).toBeVisible();
  await expect(page.getByRole("img", { name: "Código de la fila 1", exact: true })).toBeVisible();
  await expect(page.getByText("Escanea bien", { exact: true })).toHaveCount(3);

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Generar ZIP" }).click(),
  ]);
  expect(download.suggestedFilename()).toBe("codigos-qr.zip");
  await expect(page.getByText("20 generados.").first()).toBeVisible();

  const files = unzipSync(new Uint8Array(await readFile(await download.path())));
  expect(Object.keys(files)).toHaveLength(20);
  for (const n of [1, 20]) {
    const png = files[`mesa-${n}.png`];
    if (!png) throw new Error(`mesa-${n}.png is missing`);
    expect(await decodePng(png)).toBe(`https://ejemplo.com/mesa/${n}`);
  }
  expect(seen.errors).toEqual([]);
  expect(seen.foreign).toEqual([]);
});

test("rows that cannot be generated are flagged inline and skipped", async ({ page }) => {
  await page.goto("/#/batch");
  const emv =
    "00020101021126360014com.example.pay0114+5199999999995204000053036045802PE5909Comercio16004Lima6304";
  await page
    .getByRole("textbox", { name: "O pega las filas" })
    .fill(
      [
        "contenido",
        "https://ejemplo.com/1",
        "",
        "https://ejemplo.com/1",
        `https://ejemplo.com/?d=${emv}`,
        "https://user:pass@ejemplo.com",
      ].join("\n"),
    );
  await page.getByRole("button", { name: "Usar estas filas" }).click();
  await expect(page.getByText("1 se generará · 3 se omitirán")).toBeVisible();
  await expect(page.getByText("Repite el contenido de la fila 1.")).toBeVisible();
  await expect(page.getByText(/no genera QR de pago/)).toBeVisible();
  await expect(page.getByText(/usuario antes del dominio/)).toBeVisible();
});

test("cautions such as a plain http shortener keep the row but are shown", async ({ page }) => {
  await page.goto("/#/batch");
  await page
    .getByRole("textbox", { name: "O pega las filas" })
    .fill(["contenido", "http://bit.ly/3xYzAbC", "https://ejemplo.com/2"].join("\n"));
  await page.getByRole("button", { name: "Usar estas filas" }).click();
  await expect(page.getByText("Las 2 filas están listas · 1 fila con avisos")).toBeVisible();
  const row = page.getByRole("row").filter({ hasText: "bit.ly" });
  await expect(row.getByText("Lista", { exact: true })).toBeVisible();
  await expect(row.locator(".ui-notice--caution")).toHaveCount(2);
});

test("label captions in Central European letters print as real text", async ({ page }) => {
  const names = ["Łódź", "Ševčík", "Ōsaka", "Café €", "Mesa ñ", "日本"];
  await page.goto("/#/batch");
  await page
    .getByRole("textbox", { name: "O pega las filas" })
    .fill(["numero,nombre", ...names.map((name, n) => `${n + 1},${name}`)].join("\n"));
  await page.getByRole("button", { name: "Usar estas filas" }).click();
  await page
    .getByRole("combobox", { name: "Texto bajo el código en la hoja de etiquetas" })
    .selectOption({ label: "nombre" });
  await expect(page.getByText(/El texto de la fila 6 tiene caracteres/)).toBeVisible();

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Generar PDF de etiquetas" }).click(),
  ]);
  const text = await pdfText(page, new Uint8Array(await readFile(await download.path())));
  for (const name of names.slice(0, 5)) expect(text.replaceAll("\n", "")).toContain(name);
  expect(text.replaceAll("\n", "")).toContain("??");
});

test("the mapping stays when the language changes", async ({ page }) => {
  await page.goto("/#/batch");
  await page
    .getByRole("textbox", { name: "O pega las filas" })
    .fill(["numero,nombre", ...ROWS.slice(0, 3)].join("\n"));
  await page.getByRole("button", { name: "Usar estas filas" }).click();
  await page
    .getByRole("radiogroup", { name: "Contenido desde" })
    .getByText("Una plantilla")
    .click();
  await page.getByRole("textbox", { name: "Plantilla" }).fill("ejemplo.com/mesa/{{numero}}");
  await page
    .getByRole("combobox", { name: "Nombre de cada archivo" })
    .selectOption({ label: "nombre" });

  await page.getByRole("radiogroup", { name: "Idioma" }).getByText("EN").click();
  await expect(page.getByRole("textbox", { name: "Template" })).toHaveValue(
    "ejemplo.com/mesa/{{numero}}",
  );
  await expect(
    page.getByRole("combobox", { name: "Name of each file" }).locator("option:checked"),
  ).toHaveText("nombre");
  await expect(page.getByText("All 3 rows are ready")).toBeVisible();
});

test.describe("without the service worker, so the worker request can fail", () => {
  test.use({ serviceWorkers: "block" });

  test("a failed row check says so and can be retried", async ({ page }) => {
    await page.route("**/rows.worker-*.js", (route) => route.abort());
    await page.goto("/#/batch");
    await page
      .getByRole("textbox", { name: "O pega las filas" })
      .fill(["numero,nombre", ...ROWS.slice(0, 3)].join("\n"));
    await page.getByRole("button", { name: "Usar estas filas" }).click();
    await expect(page.getByText("No pudimos revisar las filas.")).toBeVisible();

    await page.unroute("**/rows.worker-*.js");
    await page.getByRole("button", { name: "Volver a intentar" }).click();
    await expect(page.getByText("Las 3 filas están listas")).toBeVisible();
    await expect(page.getByText("No pudimos revisar las filas.")).toHaveCount(0);
  });
});

test("a label caption the sheet font can't print names its row", async ({ page }) => {
  await page.goto("/#/batch");
  await page
    .getByRole("textbox", { name: "O pega las filas" })
    .fill(
      ["url,nombre", "https://a.pe/1,Łódź", "https://a.pe/2,日本", "https://a.pe/3,Ševčík"].join(
        "\n",
      ),
    );
  await page.getByRole("button", { name: "Usar estas filas" }).click();
  await page
    .getByRole("combobox", { name: "Texto bajo el código en la hoja de etiquetas" })
    .selectOption({ label: "nombre" });
  await expect(page.getByText(/no puede imprimir/)).toHaveText(
    "El texto de la fila 2 tiene caracteres que la hoja no puede imprimir. Saldrán como «?».",
  );
});
