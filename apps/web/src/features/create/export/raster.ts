import type { RgbaImage } from "@quiet-render/check";
import { withPngDensity } from "./png";

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("The image could not be decoded"));
    image.src = url;
  });
}

/** Loads markup or a file as an `<img>`, which runs no script and fetches nothing. */
export async function imageFromBlob<T>(
  blob: Blob,
  use: (image: HTMLImageElement) => T,
): Promise<T> {
  const url = URL.createObjectURL(blob);
  try {
    return use(await loadImage(url));
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Decoded by hand: the policy's connect-src does not allow fetching a data: URI. */
export function blobOfDataUri(uri: string): Blob {
  const comma = uri.indexOf(",");
  const type = uri.slice(5, comma).split(";")[0];
  const bytes = Uint8Array.from(atob(uri.slice(comma + 1)), (char) => char.charCodeAt(0));
  return new Blob([bytes], type ? { type } : {});
}

export function canvasOf(width: number, height: number): CanvasRenderingContext2D {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser gave no 2D canvas");
  return context;
}

export interface Raster {
  /** The exact pixels of the file, for the scan check. */
  readonly image: RgbaImage;
  toPng(dpi: number): Promise<Blob>;
}

/** Draws the SVG at `width` pixels; the height follows `aspect` (width over height). */
export function rasterizeSvg(svg: string, width: number, aspect: number): Promise<Raster> {
  const height = Math.max(1, Math.round(width / aspect));
  return imageFromBlob(new Blob([svg], { type: "image/svg+xml" }), (image) => {
    const context = canvasOf(width, height);
    context.imageSmoothingQuality = "high";
    context.drawImage(image, 0, 0, width, height);
    const { data } = context.getImageData(0, 0, width, height);
    return {
      image: { data, width, height },
      toPng: (dpi) =>
        new Promise<Blob>((resolve, reject) => {
          context.canvas.toBlob(async (blob) => {
            if (!blob) return reject(new Error("The canvas could not be encoded"));
            const bytes = withPngDensity(new Uint8Array(await blob.arrayBuffer()), dpi);
            resolve(new Blob([bytes], { type: "image/png" }));
          }, "image/png");
        }),
    };
  });
}
