import { describe, expect, test } from "vitest";
import { buildContent, type Content } from "../../../content/build";
import { CONTENT } from "../../../content/registry";
import type { ContentType, Draft } from "../../../content/spec";
import { exportBlock } from "./reasons";

const EMV =
  "00020101021126360014com.example.pay0114+5199999999995204000053036045802PE5909Comercio16004Lima6304";

function build(type: ContentType, draft: Draft = {}): Content {
  const spec = CONTENT[type];
  return buildContent(spec, { ...spec.empty, ...draft });
}

const ready = { qr: "ready", needsAcknowledgement: false, blocked: false } as const;

describe("exportBlock", () => {
  test("a valid link can be downloaded", () => {
    expect(
      exportBlock({ ...ready, content: build("url", { url: "ejemplo.com" }) }),
    ).toBeUndefined();
  });

  test("an untouched form asks for content", () => {
    expect(exportBlock({ ...ready, qr: "empty", content: build("url") })).toEqual({
      code: "empty",
    });
  });

  test("a started form names the fields it still needs", () => {
    const block = exportBlock({
      ...ready,
      qr: "empty",
      content: build("wifi", { password: "12345678" }),
    });
    expect(block?.code).toBe("missing");
  });

  test("a field with a problem other than being empty asks to fix it", () => {
    const block = exportBlock({ ...ready, qr: "empty", content: build("email", { to: "no-at" }) });
    expect(block).toEqual({ code: "invalid" });
  });

  test("a payment payload is refused before anything else", () => {
    expect(exportBlock({ ...ready, qr: "empty", content: build("text", { text: EMV }) })).toEqual({
      code: "refused",
    });
  });

  test("content too long for any code says so", () => {
    const content = build("text", { text: "x".repeat(5000) });
    expect(exportBlock({ ...ready, qr: "too_long", content })).toEqual({ code: "too_long" });
  });

  test("a risky link waits for the acknowledgement, then a mismatch still blocks", () => {
    const content = build("url", { url: "ejemplo.com" });
    expect(exportBlock({ ...ready, content, needsAcknowledgement: true })).toEqual({
      code: "acknowledge",
    });
    expect(exportBlock({ ...ready, content, blocked: true })).toEqual({ code: "blocked" });
  });

  test("a render that failed says so", () => {
    const content = build("url", { url: "ejemplo.com" });
    expect(exportBlock({ ...ready, qr: "failed", content })).toEqual({ code: "failed" });
  });
});
