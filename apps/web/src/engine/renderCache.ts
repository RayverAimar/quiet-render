import { useEffect } from "react";
import { createLru } from "./lru";
import type { LogoImage, QrResult, QrSource } from "./protocol";

const MAX_RESULTS = 160;
const MAX_URLS = 96;

const logoIds = new WeakMap<LogoImage, number>();
let nextLogoId = 1;

function logoId(logo: LogoImage | undefined): number {
  if (!logo) return 0;
  let id = logoIds.get(logo);
  if (id === undefined) {
    id = nextLogoId++;
    logoIds.set(logo, id);
  }
  return id;
}

/** One string per render request; a logo counts by identity, its data URI is too long to compare. */
export function qrKey({ text, design, purpose, logo }: QrSource): string {
  return JSON.stringify([text, purpose, logoId(logo), design]);
}

/** Renders already made, so a design seen once (a thumbnail, a peek) shows again at once. */
export const qrResults = createLru<string, QrResult>(MAX_RESULTS);

interface UrlEntry {
  readonly svg: string;
  readonly url: string;
  users: number;
  cached: boolean;
}

const live = new Map<string, UrlEntry>();

// A URL leaves with the last of the cache and its users, never while an <img> still shows it.
function forget(entry: UrlEntry): void {
  if (entry.users > 0 || entry.cached) return;
  URL.revokeObjectURL(entry.url);
  live.delete(entry.svg);
}

const recent = createLru<string, UrlEntry>(MAX_URLS, (entry) => {
  entry.cached = false;
  forget(entry);
});

function entryFor(svg: string): UrlEntry {
  let entry = live.get(svg);
  if (!entry) {
    entry = {
      svg,
      url: URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" })),
      users: 0,
      cached: true,
    };
    live.set(svg, entry);
  }
  entry.cached = true;
  recent.set(svg, entry);
  return entry;
}

/** A blob URL for the SVG, for an `<img>` that runs no script; the same one each time it is seen. */
export function useSvgUrl(svg: string): string;
export function useSvgUrl(svg: string | undefined): string | undefined;
export function useSvgUrl(svg: string | undefined): string | undefined {
  const url = svg === undefined ? undefined : entryFor(svg).url;
  useEffect(() => {
    if (svg === undefined) return;
    const entry = entryFor(svg);
    entry.users++;
    return () => {
      entry.users--;
      forget(entry);
    };
  }, [svg]);
  return url;
}
