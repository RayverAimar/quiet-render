import { DataTooLongError, type QrCode } from "@quiet-render/encoder";
import { captionFont, encodeForDesign, type Ir, layout } from "@quiet-render/render";
import { loadFonts } from "./fonts";
import type { QrSource, TooLong } from "./protocol";

export type Composition = { readonly ok: true; readonly qr: QrCode; readonly ir: Ir } | TooLong;

export async function compose({ text, design, purpose, logo }: QrSource): Promise<Composition> {
  let qr: QrCode;
  try {
    qr = encodeForDesign(text, design, purpose);
  } catch (error) {
    if (error instanceof DataTooLongError) return { ok: false, reason: "too_long" };
    throw error;
  }
  const ir = layout(qr, design, {
    ...(logo && { logoAspect: logo.aspect }),
    ...(captionFont(design) && { fonts: await loadFonts() }),
  });
  return { ok: true, qr, ir };
}
