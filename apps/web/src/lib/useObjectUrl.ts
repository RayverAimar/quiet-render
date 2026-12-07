import { useEffect, useState } from "react";

/** A blob URL for the SVG, for an `<img>`: that runs no script and loads nothing, whatever it holds. */
export function useObjectUrl(svg: string | undefined): string | undefined {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!svg) {
      setUrl(undefined);
      return;
    }
    const next = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [svg]);
  return url;
}
