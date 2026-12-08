import { defaultDesign } from "@quiet-render/render";
import { expect, test } from "vitest";
import { hasCaption, readableOn, withCaption, withFrameStyle, withoutCaption } from "./frame";

const brown = { ...defaultDesign, foreground: { type: "solid", color: "#5a3a22" } } as const;

test("a first frame takes the code's colour with readable text on it", () => {
  const framed = withFrameStyle(brown, "border", "Scan me");
  expect(framed.frame).toMatchObject({ style: "border", color: "#5a3a22", textColor: "#ffffff" });
  expect(readableOn("#f0e68c")).toBe("#111827");
});

test("changing between frames keeps a colour the person chose", () => {
  const own = { ...brown, frame: { ...brown.frame, style: "border", color: "#123456" } } as const;
  expect(withFrameStyle(own, "rounded-border", "Scan me").frame.color).toBe("#123456");
});

test("a frame with a band starts with a caption instead of a blank band", () => {
  expect(withFrameStyle(brown, "banner-bottom", "Scan me").frame.text).toBe("Scan me");
  expect(withFrameStyle(brown, "border", "Scan me").frame.text).toBe("");
});

test("typing a caption without a frame adds a band for it in the code's colour", () => {
  const captioned = withCaption(brown, "Menu");
  expect(hasCaption(captioned)).toBe(true);
  expect(captioned.frame).toMatchObject({ text: "Menu", color: "#5a3a22" });
  expect(withCaption(brown, "").frame.style).toBe("none");
  const ticket = { ...brown, frame: { ...brown.frame, style: "ticket" } } as const;
  expect(withCaption(ticket, "Hola").frame.style).toBe("ticket");
});

test("removing the caption takes away the band that held it", () => {
  const removed = withoutCaption(withCaption(brown, "Escanea y conéctate"));
  expect(removed.frame).toMatchObject({ style: "none", text: "" });
});
