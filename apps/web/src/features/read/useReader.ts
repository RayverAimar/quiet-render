import { useCallback, useEffect, useRef, useState } from "react";
import { decodeBitmap } from "./decode/reader";

export type ReaderState =
  | { readonly status: "idle" }
  | { readonly status: "reading" }
  /** Every code in the image, each once; most images hold one. */
  | { readonly status: "found"; readonly texts: readonly string[] }
  | { readonly status: "not_found" }
  | { readonly status: "not_an_image" };

export interface Reader {
  readonly state: ReaderState;
  readImage(image: Blob): void;
  /** Payloads the camera already decoded. */
  accept(texts: readonly string[]): void;
  reset(): void;
}

// Large enough that a code exported at any size still has several pixels per module.
const SVG_SIDE = 1600;

export function isSvg(image: Blob): boolean {
  return image.type === "image/svg+xml" || (image instanceof File && /\.svg$/i.test(image.name));
}

/** Browsers can't make a bitmap from an SVG file; an <img>, which loads nothing external, draws it. */
async function svgBitmap(image: Blob): Promise<ImageBitmap> {
  const url = URL.createObjectURL(image);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const ratio =
      img.naturalWidth > 0 && img.naturalHeight > 0 ? img.naturalWidth / img.naturalHeight : 1;
    const width = Math.round(ratio >= 1 ? SVG_SIDE : SVG_SIDE * ratio);
    const height = Math.round(ratio >= 1 ? SVG_SIDE / ratio : SVG_SIDE);
    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("No 2D context");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, width, height);
    context.drawImage(img, 0, 0, width, height);
    return await createImageBitmap(canvas);
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function read(image: Blob, signal: AbortSignal): Promise<ReaderState> {
  let bitmap: ImageBitmap;
  try {
    bitmap = isSvg(image) ? await svgBitmap(image) : await createImageBitmap(image);
  } catch {
    return { status: "not_an_image" };
  }
  try {
    const texts = await decodeBitmap(bitmap, signal);
    return texts.length === 0 ? { status: "not_found" } : { status: "found", texts };
  } catch {
    return { status: "not_found" };
  }
}

export function useReader(): Reader {
  const [state, setState] = useState<ReaderState>({ status: "idle" });
  const inFlight = useRef<AbortController | undefined>(undefined);

  const cancel = useCallback(() => {
    inFlight.current?.abort();
    inFlight.current = undefined;
  }, []);

  useEffect(() => cancel, [cancel]);

  const readImage = useCallback(
    (image: Blob) => {
      cancel();
      const controller = new AbortController();
      inFlight.current = controller;
      setState({ status: "reading" });
      void read(image, controller.signal).then((next) => {
        if (!controller.signal.aborted) setState(next);
      });
    },
    [cancel],
  );

  return {
    state,
    readImage,
    accept: useCallback(
      (texts: readonly string[]) => {
        cancel();
        setState({ status: "found", texts });
      },
      [cancel],
    ),
    reset: useCallback(() => {
      cancel();
      setState({ status: "idle" });
    }, [cancel]),
  };
}
