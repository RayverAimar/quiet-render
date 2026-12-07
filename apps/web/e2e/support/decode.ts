import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import type { Page } from "@playwright/test";
import { prepareZXingModule, readBarcodes } from "zxing-wasm/reader";

const require = createRequire(import.meta.url);
let ready: Promise<unknown> | undefined;

/** The text zxing reads from a PNG file, with its wasm loaded from node_modules. */
export async function decodePng(png: Uint8Array): Promise<string | undefined> {
  ready ??= prepareZXingModule({
    overrides: { wasmBinary: readFileSync(require.resolve("zxing-wasm/reader/zxing_reader.wasm")) },
    fireImmediately: true,
  });
  await ready;
  const [result] = await readBarcodes(new Blob([new Uint8Array(png)]), {
    formats: ["QRCode"],
    tryHarder: true,
  });
  return result?.text;
}

function fromDataUrl(url: string): Uint8Array {
  return Buffer.from(url.slice(url.indexOf(",") + 1), "base64");
}

/** A page in a context of its own, so its requests are not the app's. */
async function scratchPage(page: Page): Promise<Page> {
  const browser = page.context().browser();
  if (!browser) throw new Error("The test page has no browser");
  return (await browser.newContext()).newPage();
}

/** Draws an SVG file the way an image viewer would and returns the PNG. */
export async function svgToPng(page: Page, svg: string, width: number): Promise<Uint8Array> {
  const blank = await scratchPage(page);
  const url = await blank.evaluate(
    async ([markup, side]) => {
      const image = new Image();
      image.src = URL.createObjectURL(new Blob([markup], { type: "image/svg+xml" }));
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = side;
      canvas.height = Math.round((side * image.naturalHeight) / image.naturalWidth);
      canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL("image/png");
    },
    [svg, width] as const,
  );
  await blank.context().close();
  return fromDataUrl(url);
}

export interface RenderedPdf {
  readonly png: Uint8Array;
  readonly pages: number;
  /** Page size in PDF points (1/72 inch). */
  readonly widthPt: number;
  readonly heightPt: number;
}

const PDFJS_ORIGIN = "http://pdfjs.test";
const PDFJS_FILES: Readonly<Record<string, string>> = {
  "/pdf.mjs": "pdfjs-dist/build/pdf.mjs",
  "/pdf.worker.mjs": "pdfjs-dist/build/pdf.worker.mjs",
};

/** A scratch page that serves pdf.js from node_modules. */
async function pdfViewer(page: Page): Promise<Page> {
  const viewer = await scratchPage(page);
  await viewer.route(`${PDFJS_ORIGIN}/**`, (route) => {
    const file = PDFJS_FILES[new URL(route.request().url()).pathname];
    return file
      ? route.fulfill({ contentType: "text/javascript", body: readFileSync(require.resolve(file)) })
      : route.fulfill({ contentType: "text/html", body: "<!doctype html><title>pdf</title>" });
  });
  await viewer.goto(`${PDFJS_ORIGIN}/`);
  return viewer;
}

/** Renders the first page of a PDF with pdf.js. */
export async function renderPdf(page: Page, pdf: Uint8Array): Promise<RenderedPdf> {
  const viewer = await pdfViewer(page);
  const rendered = await viewer.evaluate(async (base64) => {
    const pdfjs = await import(`${location.origin}/pdf.mjs`);
    pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.mjs";
    const data = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
    const document_ = await pdfjs.getDocument({ data }).promise;
    const first = await document_.getPage(1);
    const [, , widthPt, heightPt] = first.view;
    const viewport = first.getViewport({ scale: 4 });
    const canvas = document.createElement("canvas");
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    await first.render({ canvas, canvasContext: canvas.getContext("2d"), viewport }).promise;
    return { url: canvas.toDataURL("image/png"), pages: document_.numPages, widthPt, heightPt };
  }, Buffer.from(pdf).toString("base64"));
  await viewer.context().close();
  return { ...rendered, png: fromDataUrl(rendered.url) };
}

/** The text pdf.js extracts from every page, each text item on its own line. */
export async function pdfText(page: Page, pdf: Uint8Array): Promise<string> {
  const viewer = await pdfViewer(page);
  const text = await viewer.evaluate(async (base64) => {
    const pdfjs = await import(`${location.origin}/pdf.mjs`);
    pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.mjs";
    const data = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
    const document_ = await pdfjs.getDocument({ data }).promise;
    const lines: string[] = [];
    for (let n = 1; n <= document_.numPages; n++) {
      const content = await (await document_.getPage(n)).getTextContent();
      for (const item of content.items) if ("str" in item) lines.push(item.str);
    }
    return lines.join("\n");
  }, Buffer.from(pdf).toString("base64"));
  await viewer.context().close();
  return text;
}
