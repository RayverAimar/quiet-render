import type { Design } from "@quiet-render/render";
import type { ImgHTMLAttributes } from "react";
import { cx } from "../lib/cx";
import "./CodeImage.css";

interface CodeImageProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, "src" | "alt"> {
  readonly design: Design;
  readonly src: string;
  readonly alt: string;
}

/** A rendered code on the white plate it is judged on, unless its frame already gives it an edge. */
export function CodeImage({ design, src, alt, className, ...rest }: CodeImageProps) {
  const ownEdge = design.frame.style !== "none" && design.background.type !== "transparent";
  return (
    <img
      {...rest}
      src={src}
      alt={alt}
      className={cx("ui-code-image", ownEdge && "ui-code-image--own-edge", className)}
    />
  );
}
