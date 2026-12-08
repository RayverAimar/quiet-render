import { encodeText } from "@quiet-render/encoder";
import {
  type Design,
  defaultDesign,
  encodeOptionsFor,
  logoBudget,
  logoUsage,
  MAX_LOGO_RATIO,
} from "@quiet-render/render";
import { expect, test } from "vitest";
import { factsFor } from "../../../engine/facts";
import {
  fitLogo,
  MAX_GROWTH_VERSIONS,
  makeRoom,
  placeLogo,
  SUGGESTED_LOGO_RATIO,
} from "./logoRoom";

const PAYLOAD = "https://ejemplo.com/carta";
const LONG = "https://ejemplo.com/eventos/2026/aniversario-del-club?invitado=familia-garcia";
const withLogo = {
  ...defaultDesign,
  logo: { assetId: "logo", sizeRatio: 0.2, padding: 1, shape: "square", clearModules: true },
} as const;

test("making room grows the code a few versions and lands the logo below the warning", () => {
  const before = encodeText(LONG, encodeOptionsFor(withLogo));
  const room = makeRoom(withLogo, LONG, "screen");
  if (room.kind !== "grown" || !room.design.logo)
    throw new Error("expected room for a larger logo");
  const after = encodeText(LONG, encodeOptionsFor(room.design));
  expect(room.from).toBe(before.version);
  expect(after.version).toBe(room.to);
  expect(room.to - room.from).toBeGreaterThan(0);
  expect(room.to - room.from).toBeLessThanOrEqual(MAX_GROWTH_VERSIONS);
  expect(room.sizeRatio).toBeGreaterThan(withLogo.logo.sizeRatio);
  expect(logoUsage(after, room.design.logo)).toBeLessThan(0.85);
});

test("each press grows further until the logo is at its largest", () => {
  let design: Design = withLogo;
  let presses = 0;
  for (;;) {
    const room = makeRoom(design, LONG, "screen");
    if (room.kind !== "grown") {
      expect(["at-max", "no-gain"]).toContain(room.kind);
      break;
    }
    expect(room.sizeRatio).toBeGreaterThan(design.logo?.sizeRatio ?? 0);
    design = room.design;
    presses++;
    if (presses > 20) throw new Error("growth never stops");
  }
  expect(presses).toBeGreaterThan(0);
});

test("there is nothing to grow without content, and a logo at the limit says so", () => {
  expect(makeRoom(withLogo, "", "screen").kind).toBe("no-content");
  expect(makeRoom(defaultDesign, PAYLOAD, "screen").kind).toBe("no-content");
  const largest = { ...withLogo, logo: { ...withLogo.logo, sizeRatio: MAX_LOGO_RATIO } };
  expect(makeRoom(largest, PAYLOAD, "screen").kind).toBe("at-max");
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

test("fitting the logo lands on the size the scan check's verdict suggests", () => {
  const huge = { ...withLogo, logo: { ...withLogo.logo, sizeRatio: 0.4 } };
  const qr = encodeText(PAYLOAD, encodeOptionsFor(huge));
  const suggested = factsFor(huge, qr).logo?.quietSizeRatio;
  expect(fitLogo(huge, PAYLOAD, "screen").logo?.sizeRatio).toBe(suggested);
});

test("a logo that already fits, or has no content yet, is left alone", () => {
  const small = { ...withLogo, logo: { ...withLogo.logo, sizeRatio: 0.05 } };
  expect(fitLogo(small, PAYLOAD, "screen")).toBe(small);
  expect(fitLogo(withLogo, "", "screen")).toBe(withLogo);
  expect(fitLogo(defaultDesign, PAYLOAD, "screen")).toBe(defaultDesign);
});

test("a first logo that would land as a speck grows the code a few versions to make room", () => {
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

test("growing for a logo keeps automatic error correction when it lands on H", () => {
  const room = makeRoom(withLogo, LONG, "screen");
  if (room.kind !== "grown") throw new Error("expected room for a larger logo");
  const { ecl } = encodeText(LONG, encodeOptionsFor(room.design));
  if (ecl === "H") expect(room.design.ecl).toBe("auto");
  else expect(room.design.ecl).toBe(ecl);
});
