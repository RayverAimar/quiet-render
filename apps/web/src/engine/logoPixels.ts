import type { RgbaImage } from "@quiet-render/check";
import type { LogoImage } from "./protocol";

let last: { readonly uri: string; readonly pixels: Promise<RgbaImage> } | undefined;

async function decode(uri: string): Promise<RgbaImage> {
  // fetch() of a data: URI is a connection the content policy refuses.
  const bytes = Uint8Array.from(atob(uri.slice(uri.indexOf(",") + 1)), (char) =>
    char.charCodeAt(0),
  );
  const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
  const { width, height } = bitmap;
  const context = new OffscreenCanvas(width, height).getContext("2d");
  if (!context) throw new Error("No 2D context in this worker");
  context.drawImage(bitmap, 0, 0);
  bitmap.close();
  return { data: context.getImageData(0, 0, width, height).data, width, height };
}

/** The logo's pixels for the rasterizer, decoded once per image. */
export function logoPixels(logo: LogoImage): Promise<RgbaImage> {
  if (last?.uri !== logo.uri) last = { uri: logo.uri, pixels: decode(logo.uri) };
  return last.pixels;
}
