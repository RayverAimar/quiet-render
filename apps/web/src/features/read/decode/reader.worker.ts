import { decodeZxing, initZxing } from "@quiet-render/check";
import wasmUrl from "zxing-wasm/reader/zxing_reader.wasm?url";
import { serveWorker } from "../../../engine/rpc";

// Phone photos are 12+ megapixels; a code is still several pixels per module at this size.
const MAX_SIDE = 2400;

serveWorker<ImageBitmap, string | null>(async (bitmap, { signal }) => {
  try {
    await initZxing({ wasmUrl });
    signal.throwIfAborted();
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const context = new OffscreenCanvas(width, height).getContext("2d", {
      willReadFrequently: true,
    });
    if (!context) throw new Error("No 2D context in this worker");
    // Transparent pixels read as black; a white ground keeps dark-on-transparent codes readable.
    context.fillStyle = "#fff";
    context.fillRect(0, 0, width, height);
    context.drawImage(bitmap, 0, 0, width, height);
    const image = { data: context.getImageData(0, 0, width, height).data, width, height };
    const [first] = await decodeZxing(image);
    return first?.text ?? null;
  } finally {
    bitmap.close();
  }
});
