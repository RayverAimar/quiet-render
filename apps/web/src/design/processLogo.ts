import type { LogoImage } from "../engine/protocol";
import { canvasOf, imageFromBlob } from "../export/raster";
import { blobOfDataUri } from "../lib/dataUri";
import type { LogoAsset } from "./logoAssets";
import { paletteOf } from "./palette";

const MAX_BYTES = 5 * 1024 * 1024;
const MAX_SIDE = 512;

const SVG = "image/svg+xml";
const TYPES: Readonly<Record<string, string>> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  svg: SVG,
};
export const LOGO_ACCEPT = [...new Set(Object.values(TYPES))].join(",");

export type LogoProblem = "unsupported" | "too_large" | "unreadable";

export class LogoFileError extends Error {
  readonly problem: LogoProblem;

  constructor(problem: LogoProblem) {
    super(`Logo file: ${problem}`);
    this.name = "LogoFileError";
    this.problem = problem;
  }
}

function typeOf(file: File): string | undefined {
  const known = Object.values(TYPES).find((type) => type === file.type);
  return known ?? TYPES[file.name.split(".").pop()?.toLowerCase() ?? ""];
}

/**
 * Draws the image through an `<img>` (so an SVG runs no script and loads nothing) and re-encodes
 * it as PNG of at most 512 px, which drops metadata such as location and author.
 */
function redraw(blob: Blob): Promise<LogoAsset> {
  const vector = blob.type === SVG;
  return imageFromBlob(blob, (image) => {
    // An SVG without a size reports none; it is vector, so any size is its own.
    const naturalWidth = image.naturalWidth || MAX_SIDE;
    const naturalHeight = image.naturalHeight || MAX_SIDE;
    const longest = Math.max(naturalWidth, naturalHeight);
    const scale = vector ? MAX_SIDE / longest : Math.min(1, MAX_SIDE / longest);
    const width = Math.max(1, Math.round(naturalWidth * scale));
    const height = Math.max(1, Math.round(naturalHeight * scale));
    const context = canvasOf(width, height);
    context.imageSmoothingQuality = "high";
    context.drawImage(image, 0, 0, width, height);
    return {
      uri: context.canvas.toDataURL("image/png"),
      aspect: width / height,
      palette: paletteOf(context.getImageData(0, 0, width, height)),
    };
  });
}

/** Turns an uploaded file into the logo the code embeds, without it leaving the device. */
export async function processLogo(file: File): Promise<LogoAsset> {
  const type = typeOf(file);
  if (!type) throw new LogoFileError("unsupported");
  if (file.size > MAX_BYTES) throw new LogoFileError("too_large");
  try {
    return await redraw(new Blob([file], { type }));
  } catch {
    throw new LogoFileError("unreadable");
  }
}

/** A logo from a link or a file is someone else's bytes: it goes through the same redraw. */
export async function cleanLogo(logo: LogoImage): Promise<LogoAsset | undefined> {
  try {
    return await redraw(blobOfDataUri(logo.uri));
  } catch {
    return undefined;
  }
}
