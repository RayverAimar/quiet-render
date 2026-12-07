import { drawToCanvas, type Ir } from "@quiet-render/render";
import { type Zippable, zipSync } from "fflate";
import { compose } from "../../../engine/compose";
import type { LogoImage } from "../../../engine/protocol";
import { serveWorker } from "../../../engine/rpc";
import { svgIdPrefixer } from "../../../engine/svgIds";
import { withPngDensity } from "../../create/export/png";
import type { ZipProgress, ZipRequest, ZipResult } from "./protocol";
import { svgFile } from "./svgFile";

const YIELD_EVERY = 20;

async function bitmapOf(logo: LogoImage): Promise<ImageBitmap> {
  // fetch() of a data: URI is a connection the content policy refuses.
  const bytes = Uint8Array.from(atob(logo.uri.slice(logo.uri.indexOf(",") + 1)), (char) =>
    char.charCodeAt(0),
  );
  return createImageBitmap(new Blob([bytes], { type: "image/png" }));
}

async function png(
  ir: Ir,
  request: ZipRequest,
  logo: ImageBitmap | undefined,
): Promise<Uint8Array> {
  const pixelsPerModule = request.widthPx / ir.viewBox.width;
  const width = request.widthPx;
  const height = Math.max(1, Math.round(ir.viewBox.height * pixelsPerModule));
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("No 2D context in this worker");
  const assetId = request.design.logo?.assetId;
  drawToCanvas(ir, context, {
    createPath: (d) => new Path2D(d),
    pixelsPerModule,
    ...(assetId && logo && { logos: { [assetId]: logo } }),
  });
  const blob = await canvas.convertToBlob({ type: "image/png" });
  return withPngDensity(new Uint8Array(await blob.arrayBuffer()), request.dpi);
}

serveWorker<ZipRequest, ZipResult, ZipProgress>(async (request, { signal, progress }) => {
  const { files, design, purpose, logo, format } = request;
  const bitmap = format === "png" && design.logo && logo ? await bitmapOf(logo) : undefined;
  const encoder = new TextEncoder();
  const idPrefix = svgIdPrefixer(design, logo);
  const zippable: Zippable = {};
  const skipped: number[] = [];
  for (const [n, file] of files.entries()) {
    if (n % YIELD_EVERY === 0) await new Promise((resolve) => setTimeout(resolve, 0));
    signal.throwIfAborted();
    const composed = await compose({
      text: file.payload,
      design,
      purpose,
      ...(logo && { logo }),
    });
    if (!composed.ok) {
      skipped.push(file.number);
      continue;
    }
    zippable[file.name] =
      format === "svg"
        ? [encoder.encode(svgFile(composed.ir, request, idPrefix(file.payload))), { level: 6 }]
        : // PNG data is already deflated.
          [await png(composed.ir, request, bitmap), { level: 0 }];
    progress({ completed: n + 1, total: files.length });
  }
  bitmap?.close();
  signal.throwIfAborted();
  return { zip: zipSync(zippable), skipped };
});
