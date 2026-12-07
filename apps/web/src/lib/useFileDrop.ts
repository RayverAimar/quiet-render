import { type DragEvent, useCallback, useState } from "react";

export interface FileDrop {
  /** Files are being dragged over the target. */
  readonly over: boolean;
  readonly targetProps: {
    onDragEnter(event: DragEvent): void;
    onDragOver(event: DragEvent): void;
    onDragLeave(event: DragEvent): void;
    onDrop(event: DragEvent): void;
  };
}

/** A drop target for files; `pick` chooses the one to take from what was dropped. */
export function useFileDrop(
  pick: (files: readonly File[]) => File | undefined,
  onFile: (file: File) => void,
): FileDrop {
  const [over, setOver] = useState(false);

  const hover = useCallback((event: DragEvent) => {
    if (!event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    setOver(true);
  }, []);

  return {
    over,
    targetProps: {
      onDragEnter: hover,
      onDragOver: hover,
      onDragLeave: (event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(false);
      },
      onDrop: (event) => {
        event.preventDefault();
        setOver(false);
        const file = pick([...event.dataTransfer.files]);
        if (file) onFile(file);
      },
    },
  };
}
