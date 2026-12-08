import { type Design, defaultDesign, parseDesign } from "@quiet-render/render";
import { pngBase64 } from "../lib/dataUri";
import { readStoredJson, storedFields } from "../lib/store";
import type { Editable } from "./fixes";
import type { LogoAsset } from "./logoAssets";
import { type OutputSettings, parseOutput } from "./output";

export const DESIGN_KEY = "quiet-render:last-design";

const COLOR = /^#[0-9a-f]{6}$/;
// Storage holds about 5 MB per origin; a logo beyond this stays for the session only.
const MAX_STORED_URI = 1_500_000;

export interface Restored {
  readonly state: Editable;
  readonly logo?: { readonly id: string; readonly asset: LogoAsset };
}

function parseLogo(stored: unknown): LogoAsset | undefined {
  const { uri, aspect, palette } = storedFields<keyof LogoAsset>(stored);
  if (typeof uri !== "string" || pngBase64(uri) === undefined) return undefined;
  if (typeof aspect !== "number" || !(aspect > 0) || !Number.isFinite(aspect)) return undefined;
  const colors = Array.isArray(palette) ? palette : [];
  return {
    uri,
    aspect,
    palette: colors.filter(
      (color): color is string => typeof color === "string" && COLOR.test(color),
    ),
  };
}

/** The last design is untrusted input: it is parsed like any other, and a logo without its image is dropped. */
export function restoreEditor(stored: unknown): Restored {
  const raw = storedFields<"design" | "output" | "logo">(stored);
  const parsed = parseDesign(raw.design);
  const design: Design = parsed.ok ? parsed.design : defaultDesign;
  const output = parseOutput(raw.output);
  const asset = parseLogo(raw.logo);
  if (design.logo && asset) {
    return { state: { design, output }, logo: { id: design.logo.assetId, asset } };
  }
  return { state: { design: { ...design, logo: null }, output } };
}

export function readStoredEditor(): Restored {
  return restoreEditor(readStoredJson(DESIGN_KEY));
}

export function serializeEditor(state: Editable, logo: LogoAsset | undefined): string {
  const keepsLogo = state.design.logo && logo && logo.uri.length <= MAX_STORED_URI;
  return JSON.stringify({
    design: keepsLogo ? state.design : { ...state.design, logo: null },
    output: state.output,
    ...(keepsLogo && { logo }),
  });
}

/** A design with the logo image it shows, as saving and sharing take it. */
export interface CurrentDesign {
  readonly design: Design;
  readonly logo?: LogoAsset;
}

export interface StoredDesign extends CurrentDesign {
  readonly output: OutputSettings;
}

export function readCurrentDesign(): StoredDesign {
  const { state, logo } = readStoredEditor();
  return logo ? { ...state, logo: logo.asset } : state;
}
