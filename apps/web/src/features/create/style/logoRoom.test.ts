import { encodeText } from "@quiet-render/encoder";
import { defaultDesign, encodeOptionsFor, logoBudget, maxLogoRatio } from "@quiet-render/render";
import { expect, test } from "vitest";
import { logoUsage } from "../../../engine/facts";
import { fitLogo, makeRoom, nextLogoRatio, placeLogo, SUGGESTED_LOGO_RATIO } from "./logoRoom";

const PAYLOAD = "https://ejemplo.com/carta";
const withLogo = {
  ...defaultDesign,
  logo: { assetId: "logo", sizeRatio: 0.2, padding: 1, shape: "square", clearModules: true },
} as const;

test("the next size is five points above today's limit, up to 40%", () => {
  expect(nextLogoRatio(0.213)).toBe(0.26);
  expect(nextLogoRatio(0)).toBe(0.1);
  expect(nextLogoRatio(0.38)).toBe(0.4);
  expect(nextLogoRatio(0.4)).toBeUndefined();
});

test("making room yields a design whose larger logo is within budget", () => {
  const before = encodeText(PAYLOAD, encodeOptionsFor(withLogo));
  const limit = maxLogoRatio(before, withLogo.logo);
  const grown = makeRoom(withLogo, PAYLOAD, limit);
  if (!grown?.design.logo) throw new Error("expected room for a larger logo");
  expect(grown.sizeRatio).toBeGreaterThan(limit);
  const after = encodeText(PAYLOAD, encodeOptionsFor(grown.design));
  expect(after.version).toBe(grown.version);
  expect(after.version).toBeGreaterThan(before.version);
  expect(logoBudget(after, grown.design.logo).ok).toBe(true);
});

test("there is nothing to grow without a logo, content or headroom", () => {
  expect(makeRoom(defaultDesign, PAYLOAD, 0.2)).toBeUndefined();
  expect(makeRoom(withLogo, "", 0.2)).toBeUndefined();
  expect(makeRoom(withLogo, PAYLOAD, 0.4)).toBeUndefined();
});

test("a new logo is sized to the budget of the code it lands on", () => {
  const huge = { ...withLogo, logo: { ...withLogo.logo, sizeRatio: 0.4 } };
  const fitted = fitLogo(huge, PAYLOAD, "screen");
  if (!fitted.logo) throw new Error("the logo must stay");
  const qr = encodeText(PAYLOAD, encodeOptionsFor(fitted));
  expect(fitted.logo.sizeRatio).toBeLessThan(0.4);
  expect(logoBudget(qr, fitted.logo).ok).toBe(true);
  expect(logoUsage(qr, fitted.logo)).toBeLessThan(0.85);
});

test("a logo that already fits, or has no content yet, is left alone", () => {
  const small = { ...withLogo, logo: { ...withLogo.logo, sizeRatio: 0.05 } };
  expect(fitLogo(small, PAYLOAD, "screen")).toBe(small);
  expect(fitLogo(withLogo, "", "screen")).toBe(withLogo);
  expect(fitLogo(defaultDesign, PAYLOAD, "screen")).toBe(defaultDesign);
});

test("a first logo that would land as a speck grows the code to make room", () => {
  const speck = fitLogo(withLogo, PAYLOAD, "screen").logo?.sizeRatio ?? 0;
  expect(speck).toBeLessThan(SUGGESTED_LOGO_RATIO);
  const placed = placeLogo(withLogo, PAYLOAD, "screen");
  if (!placed.design.logo || placed.grownTo === undefined)
    throw new Error("expected the code to grow");
  expect(placed.design.logo.sizeRatio).toBeGreaterThanOrEqual(SUGGESTED_LOGO_RATIO);
  const qr = encodeText(PAYLOAD, encodeOptionsFor(placed.design));
  expect(qr.version).toBe(placed.grownTo);
  expect(logoUsage(qr, placed.design.logo)).toBeLessThan(0.85);
});

test("the code stays as it is when growing would not make the logo larger", () => {
  const small = { ...withLogo, logo: { ...withLogo.logo, sizeRatio: 0.05 } };
  expect(placeLogo(small, PAYLOAD, "screen")).toEqual({ design: small });
  expect(placeLogo(withLogo, "", "screen")).toEqual({ design: withLogo });
});
