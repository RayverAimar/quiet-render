import { initZxing, type RgbaImage, runCheck } from "@quiet-render/check";
import { type Ir, MAX_RASTER_PIXELS, rasterize } from "@quiet-render/render";
import wasmUrl from "zxing-wasm/reader/zxing_reader.wasm?url";
import { compose } from "./compose";
import { factsFor } from "./facts";
import { logoPixels } from "./logoPixels";
import type { CheckProgressUpdate, CheckRequest, CheckResult } from "./protocol";
import { serveWorker } from "./rpc";

const PIXELS_PER_MODULE = 8;

async function draw(ir: Ir, request: CheckRequest): Promise<RgbaImage> {
  const { width, height } = ir.viewBox;
  const pixelsPerModule = Math.min(
    PIXELS_PER_MODULE,
    Math.floor(Math.sqrt(MAX_RASTER_PIXELS / (width * height))),
    (request.width ?? Number.POSITIVE_INFINITY) / width,
  );
  const logoBitmap = request.design.logo && request.logo && (await logoPixels(request.logo));
  return rasterize(ir, { pixelsPerModule, ...(logoBitmap && { logoBitmap }) });
}

serveWorker<CheckRequest, CheckResult, CheckProgressUpdate>(
  async (request, { signal, progress }) => {
    await initZxing({ wasmUrl });
    const composed = await compose(request);
    if (!composed.ok) return composed;
    signal.throwIfAborted();
    const { qr, ir } = composed;
    const image = request.image ?? (await draw(ir, request));
    const report = await runCheck(
      {
        image,
        expected: new TextEncoder().encode(request.text),
        pixelsPerModule: image.width / ir.viewBox.width,
        facts: factsFor(request.design, qr, request.printSideMm),
      },
      { signal, onProgress: ({ completed, total }) => progress({ completed, total }) },
    );
    return { ok: true, report };
  },
);
