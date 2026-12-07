import type { NamedDecoder } from "./types";

/** Structural type of jsQR's default export, so this package does not depend on jsqr at runtime. */
export type JsqrFunction = (
  data: Uint8ClampedArray,
  width: number,
  height: number,
  options?: { inversionAttempts?: "dontInvert" | "onlyInvert" | "attemptBoth" | "invertFirst" },
) => { readonly binaryData: readonly number[]; readonly data: string } | null;

/** Advisory second opinion; never the pass gate. */
export function jsqrDecoder(jsQR: JsqrFunction): NamedDecoder {
  return {
    name: "jsqr",
    decode: async (image) => {
      const result = jsQR(image.data, image.width, image.height, {
        inversionAttempts: "attemptBoth",
      });
      return result ? [{ bytes: Uint8Array.from(result.binaryData), text: result.data }] : [];
    },
  };
}
