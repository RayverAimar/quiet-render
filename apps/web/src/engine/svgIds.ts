import type { Design } from "@quiet-render/render";
import type { LogoImage } from "./protocol";

const FNV_OFFSET = 0x811c9dc5;
const FNV_PRIME = 0x01000193;

function fnv1a(value: string, seed: number): number {
  let hash = seed;
  for (let i = 0; i < value.length; i++) {
    hash = Math.imul(hash ^ value.charCodeAt(i), FNV_PRIME) >>> 0;
  }
  return hash;
}

/**
 * The SVG id prefix for each payload in `design`: stable for the same input, different across
 * codes, so SVGs inlined on one page never borrow each other's gradients or logo clips.
 */
export function svgIdPrefixer(design: Design, logo?: LogoImage): (text: string) => string {
  const seed = fnv1a(logo?.uri ?? "", fnv1a(JSON.stringify(design), FNV_OFFSET));
  return (text) => `qr-${fnv1a(text, seed).toString(16).padStart(8, "0")}`;
}
