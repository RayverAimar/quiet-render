import { contrastRatio, parseHex } from "@quiet-render/check";
import { captionFont, type Design, type FrameStyle } from "@quiet-render/render";
import { paintColors } from "./paint";

const WHITE = "#ffffff";
const INK = "#111827";
// The frame people reach for when they start with words.
const CAPTION_STYLE: FrameStyle = "banner-bottom";

export function hasCaption(design: Design): boolean {
  return captionFont({ ...design, frame: { ...design.frame, text: "x" } }) !== undefined;
}

export function readableOn(color: string): string {
  return contrastRatio(parseHex(WHITE), parseHex(color)) >=
    contrastRatio(parseHex(INK), parseHex(color))
    ? WHITE
    : INK;
}

/** A new frame takes the code's colour instead of defaulting to black. */
function framed(design: Design, style: FrameStyle): Design["frame"] {
  if (design.frame.style !== "none" || style === "none") return { ...design.frame, style };
  const color = paintColors(design.foreground)[0] ?? design.frame.color;
  return { ...design.frame, style, color, textColor: readableOn(color) };
}

/** Another frame style; one with room for words starts with `caption` rather than a blank band. */
export function withFrameStyle(design: Design, style: FrameStyle, caption: string): Design {
  const frame = framed(design, style);
  const next = { ...design, frame };
  if (!hasCaption(next) || frame.text !== "") return next;
  return { ...design, frame: { ...frame, text: caption } };
}

/** Typing words into a frame without room for them gives it a band to hold them. */
export function withCaption(design: Design, text: string): Design {
  const next = { ...design, frame: { ...design.frame, text } };
  if (text.trim() === "" || hasCaption(next)) return next;
  return { ...next, frame: { ...framed(next, CAPTION_STYLE), text } };
}

/** No words on the code; a frame that only existed to hold them goes too. */
export function withoutCaption(design: Design): Design {
  const style = hasCaption(design) ? "none" : design.frame.style;
  return { ...design, frame: { ...design.frame, style, text: "" } };
}
