import { useEffect, useEffectEvent } from "react";
import { type FileDrop, useFileDrop } from "../../lib/useFileDrop";
import { isSvg } from "./useReader";

function firstImage(files: readonly File[]): File | undefined {
  return files.find((file) => file.type.startsWith("image/") || isSvg(file));
}

/** Images pasted anywhere on the page, or dropped on the target. */
export function useImageDrop(onImage: (image: File) => void): FileDrop {
  const pasted = useEffectEvent(onImage);

  useEffect(() => {
    const paste = (event: ClipboardEvent) => {
      const image = firstImage([...(event.clipboardData?.files ?? [])]);
      if (!image) return;
      event.preventDefault();
      pasted(image);
    };
    document.addEventListener("paste", paste);
    return () => document.removeEventListener("paste", paste);
  }, []);

  return useFileDrop(firstImage, onImage);
}
