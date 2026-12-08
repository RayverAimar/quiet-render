import * as v from "valibot";
import { type Design, type DesignInput, DesignSchema } from "./schema";

export const PRESET_IDS = [
  "classic",
  "high-contrast",
  "rounded",
  "dots",
  "brand-accent",
  "gradient",
  "photocopy",
  "print",
  "minimal-eyes",
  "ticket",
] as const;
export type PresetId = (typeof PRESET_IDS)[number];

const INK = "#111827";
const ACCENT = "#0f5c4c";

const inputs: Record<PresetId, Omit<DesignInput, "v">> = {
  classic: {},
  "high-contrast": {
    ecl: "Q",
    quietZone: 5,
    frame: { style: "border", color: "#000000" },
  },
  rounded: {
    modules: { shape: "connected", scale: 0.9 },
    eyes: { frame: "rounded", pupil: "rounded" },
    foreground: { type: "solid", color: INK },
  },
  dots: {
    modules: { shape: "dots", scale: 0.9 },
    eyes: { frame: "circle", pupil: "circle" },
    foreground: { type: "solid", color: INK },
  },
  "brand-accent": {
    modules: { shape: "rounded", scale: 0.95 },
    foreground: { type: "solid", color: INK },
    eyes: {
      frame: "leaf",
      pupil: "leaf",
      framePaint: { type: "solid", color: ACCENT },
      pupilPaint: { type: "solid", color: ACCENT },
    },
    frame: { style: "banner-bottom", text: "Scan me", color: ACCENT, textColor: "#ffffff" },
  },
  gradient: {
    modules: { shape: "connected", scale: 0.95 },
    foreground: {
      type: "linear",
      angle: 135,
      stops: [
        { offset: 0, color: "#3b1d6e" },
        { offset: 1, color: "#0b4f6c" },
      ],
    },
    eyes: { frame: "rounded", pupil: "circle" },
  },
  photocopy: {
    ecl: "Q",
    quietZone: 6,
    modules: { shape: "square", scale: 1 },
    eyes: { frame: "square", pupil: "square" },
  },
  print: {
    ecl: "H",
    quietZone: 8,
  },
  "minimal-eyes": {
    modules: { shape: "dots", scale: 0.85 },
    eyes: { frame: "circle", pupil: "diamond" },
    foreground: { type: "solid", color: "#1f2937" },
  },
  ticket: {
    ecl: "Q",
    modules: { shape: "rounded", scale: 0.9 },
    eyes: { frame: "cut", pupil: "square" },
    frame: {
      style: "ticket",
      text: "ADMIT ONE",
      font: "dm-mono",
      color: "#1c1917",
      textColor: "#fafaf9",
    },
  },
};

export const PRESETS: Readonly<Record<PresetId, Design>> = Object.fromEntries(
  PRESET_IDS.map((id) => [id, v.parse(DesignSchema, { v: 1, ...inputs[id] })]),
) as Record<PresetId, Design>;
