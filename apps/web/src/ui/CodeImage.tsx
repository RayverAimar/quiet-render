import type { Design } from "@quiet-render/render";
import { cx } from "../lib/cx";
import "./CodeImage.css";

interface CodeImageProps {
  readonly design: Design;
  readonly src: string;
  readonly alt: string;
  readonly className?: string;
}

/** A rendered code on the white plate it is judged on, unless its frame already gives it an edge. */
export function CodeImage({ design, src, alt, className }: CodeImageProps) {
  const ownEdge = design.frame.style !== "none" && design.background.type !== "transparent";
  return (
    <img
      src={src}
      alt={alt}
      className={cx("ui-code-image", ownEdge && "ui-code-image--own-edge", className)}
    />
  );
}
