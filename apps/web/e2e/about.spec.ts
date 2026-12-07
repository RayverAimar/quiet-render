import { expect, type Page, test } from "@playwright/test";
import { watch } from "./support/watch";

interface Expected {
  readonly locale: string;
  readonly title: string;
  readonly sections: readonly string[];
  readonly labCount: RegExp;
  readonly claim: string;
  readonly policy: string;
  readonly notAdvice: string;
}

const LANGUAGES: readonly Expected[] = [
  {
    locale: "es-PE",
    title: "Privacidad y cómo funciona",
    sections: [
      "Tu contenido no sale de tu dispositivo",
      "Qué corre y dónde",
      "Cómo funciona la prueba de lectura",
      "Funciona sin internet",
      "Sin códigos de pago",
      "Compruébalo tú",
      "Créditos",
    ],
    labCount: /sobre (\d+) copias degradadas/,
    claim: "«pasó N de M pruebas de laboratorio», no «garantizado»",
    policy: "Circular 0028-2026 del BCRP",
    notAdvice: "Es nuestra interpretación, no asesoría legal.",
  },
  {
    locale: "en-US",
    title: "Privacy and how it works",
    sections: [
      "Your content never leaves your device",
      "What runs where",
      "How the scan check works",
      "Works offline",
      "No payment codes",
      "Check it yourself",
      "Credits",
    ],
    labCount: /on (\d+) degraded copies/,
    claim: "“passed N of M lab tests”, not “guaranteed”",
    policy: "BCRP Circular 0028-2026",
    notAdvice: "This is our interpretation, not legal advice.",
  },
];

async function labTestCount(page: Page, pattern: RegExp): Promise<number> {
  const text = await page.getByText(pattern).textContent();
  return Number(pattern.exec(text ?? "")?.[1]);
}

for (const expected of LANGUAGES) {
  test.describe(expected.locale, () => {
    test.use({ locale: expected.locale });

    test("the about page explains privacy, the scan check, the payment policy and credits", async ({
      page,
      baseURL,
    }) => {
      const seen = watch(page, baseURL);
      await page.goto("/#/about");
      await expect(page.getByRole("heading", { level: 1, name: expected.title })).toBeVisible();
      await expect(page.getByRole("heading", { level: 2 })).toHaveText(expected.sections);

      const count = await labTestCount(page, expected.labCount);
      expect(count).toBeGreaterThan(0);
      const check = page.getByRole("region", { name: expected.sections[2] ?? "" });
      await expect(check.getByRole("listitem")).toHaveCount(count);
      await expect(page.getByText(expected.claim)).toBeVisible();
      await expect(page.getByText(expected.policy)).toBeVisible();
      await expect(page.getByText(expected.notAdvice)).toBeVisible();
      for (const credit of [
        "Project Nayuki QR Code generator",
        "zxing-cpp · zxing-wasm",
        "mini-qr",
      ]) {
        await expect(page.getByText(credit)).toBeVisible();
      }
      expect(seen.errors).toEqual([]);
      expect(seen.foreign).toEqual([]);
    });
  });
}
