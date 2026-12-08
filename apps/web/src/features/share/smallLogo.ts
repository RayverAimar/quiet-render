import type { LogoImage } from "../../engine/protocol";
import { canvasOf, imageFromBlob } from "../../export/raster";
import { blobOfDataUri } from "../../lib/dataUri";
import { base64Bytes, MAX_LINK_LOGO_BYTES } from "./shared";

const SIDES = [64, 48, 32] as const;

export interface SmallLogo {
  readonly logo: LogoImage;
  /** Longest side in px. */
  readonly side: number;
  readonly bytes: number;
}

/** The largest copy of the logo that fits a share link, or `undefined` when none does. */
export async function smallLogo({ uri, aspect }: LogoImage): Promise<SmallLogo | undefined> {
  return imageFromBlob(blobOfDataUri(uri), (image) => {
    for (const side of SIDES) {
      const width = Math.max(1, Math.round(aspect >= 1 ? side : side * aspect));
      const height = Math.max(1, Math.round(aspect >= 1 ? side / aspect : side));
      const context = canvasOf(width, height);
      context.imageSmoothingQuality = "high";
      context.drawImage(image, 0, 0, width, height);
      const small = context.canvas.toDataURL("image/png");
      const bytes = base64Bytes(small.slice(small.indexOf(",") + 1));
      if (bytes <= MAX_LINK_LOGO_BYTES) {
        return { logo: { uri: small, aspect: width / height }, side, bytes };
      }
    }
    return undefined;
  });
}
