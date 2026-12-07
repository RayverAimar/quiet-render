import { useCallback, useEffect, useRef, useState } from "react";
import { decodeBitmap } from "./decode/reader";

export type ReaderState =
  | { readonly status: "idle" }
  | { readonly status: "reading" }
  | { readonly status: "found"; readonly text: string }
  | { readonly status: "not_found" }
  | { readonly status: "not_an_image" };

export interface Reader {
  readonly state: ReaderState;
  readImage(image: Blob): void;
  /** A payload the camera already decoded. */
  accept(text: string): void;
  reset(): void;
}

async function read(image: Blob, signal: AbortSignal): Promise<ReaderState> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(image);
  } catch {
    return { status: "not_an_image" };
  }
  try {
    const text = await decodeBitmap(bitmap, signal);
    return text === null ? { status: "not_found" } : { status: "found", text };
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
      (text: string) => {
        cancel();
        setState({ status: "found", text });
      },
      [cancel],
    ),
    reset: useCallback(() => {
      cancel();
      setState({ status: "idle" });
    }, [cancel]),
  };
}
