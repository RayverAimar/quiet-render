import { createClient } from "../../../engine/rpc";

const reader = createClient<ImageBitmap, string[]>(
  () =>
    new Worker(new URL("./reader.worker.ts", import.meta.url), { type: "module", name: "reader" }),
);

/** The text of every QR code zxing finds in the image, each once. Closes the bitmap. */
export async function decodeBitmap(bitmap: ImageBitmap, signal?: AbortSignal): Promise<string[]> {
  try {
    return await reader.call(bitmap, signal ? { signal } : {});
  } finally {
    bitmap.close();
  }
}
