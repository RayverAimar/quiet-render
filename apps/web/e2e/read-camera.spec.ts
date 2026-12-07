import { expect, test } from "@playwright/test";

test.use({
  locale: "es-PE",
  permissions: ["camera"],
  launchOptions: {
    args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"],
  },
});

test("the camera starts on request and stops when the page is left", async ({ page }) => {
  await page.addInitScript(() => {
    const open = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    const streams: MediaStream[] = [];
    Object.assign(window, { streams });
    navigator.mediaDevices.getUserMedia = async (constraints) => {
      const stream = await open(constraints);
      streams.push(stream);
      return stream;
    };
  });
  await page.goto("/#/read");
  await page.getByRole("button", { name: "Usar la cámara" }).click();
  await expect(page.getByText("Apunta al código y mantenlo dentro del recuadro.")).toBeVisible();
  const live = () =>
    page.evaluate(
      () =>
        (window as unknown as { streams: MediaStream[] }).streams
          .flatMap((stream) => stream.getTracks())
          .filter((track) => track.readyState === "live").length,
    );
  expect(await live()).toBe(1);

  await page
    .getByRole("navigation", { name: "Secciones" })
    .getByRole("link", { name: "Crear" })
    .click();
  await expect.poll(live).toBe(0);
});
