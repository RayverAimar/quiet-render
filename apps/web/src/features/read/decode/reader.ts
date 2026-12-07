import { createClient } from "../../../engine/rpc";

const reader = createClient<ImageBitmap, string | null>(
  () =>
    new Worker(new URL("./reader.worker.ts", import.meta.url), { type: "module", name: "reader" }),
);

/** The text of the first QR code zxing finds in the image, or null. Closes the bitmap. */
export async function decodeBitmap(
  bitmap: ImageBitmap,
  signal?: AbortSignal,
): Promise<string | null> {
  try {
    return await reader.call(bitmap, signal ? { signal } : {});
  } finally {
    bitmap.close();
  }
}
