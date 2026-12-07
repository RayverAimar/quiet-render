import type { Design } from "@quiet-render/render";
import type { LogoImage } from "../../../engine/protocol";

export interface LogoAsset extends LogoImage {
  /** Colours taken from the logo, darkest first, offered as swatches. */
  readonly palette: readonly string[];
}

// Kept for the session so an undo can bring back a logo that was replaced or removed.
const assets = new Map<string, LogoAsset>();

export function registerLogo(asset: LogoAsset, id: string = `logo-${Date.now().toString(36)}`) {
  assets.set(id, asset);
  return id;
}

export function logoOf(design: Design): LogoAsset | undefined {
  return design.logo ? assets.get(design.logo.assetId) : undefined;
}
