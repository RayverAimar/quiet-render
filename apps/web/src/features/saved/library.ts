import { type Design, parseDesign } from "@quiet-render/render";
import type { CurrentDesign } from "../../design/persistence";
import { cleanLogo } from "../../design/processLogo";
import { sameValue } from "../../lib/sameValue";
import { createStore } from "../../lib/store";
import { parseSharedContent, type SharedContent } from "../share/shared";
import { openSavedDb, type SavedDesign, type StoredLogo } from "./db";
import { cleanName, type DesignFile } from "./designFile";
import { renderThumbnail } from "./thumbnail";

/** What gets saved: the style, and the typed content only when the person chose to keep it. */
export interface DesignSource extends CurrentDesign {
  readonly content?: SharedContent | undefined;
}

export type Library =
  | { readonly status: "loading" }
  | { readonly status: "ready"; readonly designs: readonly SavedDesign[] }
  /** IndexedDB is blocked, as in some private windows. */
  | { readonly status: "unavailable" };

export const library = createStore<Library>({ status: "loading" });

function newest(a: SavedDesign, b: SavedDesign): number {
  return b.updatedAt - a.updatedAt;
}

/** Stored rows are untrusted like any other input: a design that no longer parses is skipped. */
export async function refresh(): Promise<void> {
  try {
    const db = await openSavedDb();
    const rows = await db.getAll("designs");
    const designs = rows.flatMap((row) => {
      const parsed = parseDesign(row.design);
      const name = cleanName(row.name);
      if (!parsed.ok || !name) return [];
      const { content: stored, ...rest } = row;
      const content = stored && parseSharedContent(stored);
      return [{ ...rest, name, design: parsed.design, ...(content && { content }) }];
    });
    library.set({ status: "ready", designs: designs.sort(newest) });
  } catch {
    library.set({ status: "unavailable" });
  }
}

async function logoId(uri: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(uri));
  const hex = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0"));
  return `logo-${hex.join("").slice(0, 32)}`;
}

/** The design as the library keeps it: its logo referenced by the image's hash. */
async function storedForm({ design, logo }: CurrentDesign): Promise<Design> {
  if (!design.logo || !logo) return { ...design, logo: null };
  return { ...design, logo: { ...design.logo, assetId: await logoId(logo.uri) } };
}

/** The saved design with exactly these settings and content, so saving twice does not make a copy. */
export async function findSaved(source: DesignSource): Promise<SavedDesign | undefined> {
  const current = library.get();
  if (current.status !== "ready") return undefined;
  const stored = await storedForm(source);
  const content = source.content && parseSharedContent(source.content);
  return current.designs.find(
    (saved) => sameValue(saved.design, stored) && sameValue(saved.content, content),
  );
}

/** Adds a design, storing its logo (once) and a thumbnail. */
export async function addDesign(name: string, source: DesignSource): Promise<SavedDesign> {
  const db = await openSavedDb();
  const { logo } = source;
  const stored = await storedForm(source);
  if (stored.logo && logo) await db.put("logos", { ...logo, id: stored.logo.assetId });
  const now = Date.now();
  const content = source.content && parseSharedContent(source.content);
  const saved: SavedDesign = {
    id: crypto.randomUUID(),
    name,
    design: stored,
    ...(content && { content }),
    thumbnail: await renderThumbnail(stored, logo),
    createdAt: now,
    updatedAt: now,
  };
  await db.put("designs", saved);
  await refresh();
  return saved;
}

async function logoOf(design: Design): Promise<StoredLogo | undefined> {
  if (!design.logo) return undefined;
  return (await openSavedDb()).get("logos", design.logo.assetId);
}

export async function withLogo(saved: SavedDesign): Promise<CurrentDesign> {
  const logo = await logoOf(saved.design);
  return logo ? { design: saved.design, logo } : { design: { ...saved.design, logo: null } };
}

export async function withLogoAndContent(saved: SavedDesign): Promise<DesignSource> {
  return { ...(await withLogo(saved)), content: saved.content };
}

export async function renameDesign(id: string, name: string): Promise<void> {
  const db = await openSavedDb();
  const saved = await db.get("designs", id);
  if (!saved) return;
  await db.put("designs", { ...saved, name, updatedAt: Date.now() });
  await refresh();
}

/** Removes the design, and its logo when no other design uses it; returns what undo needs. */
export async function removeDesign(saved: SavedDesign): Promise<StoredLogo | undefined> {
  const db = await openSavedDb();
  const logo = await logoOf(saved.design);
  await db.delete("designs", saved.id);
  if (logo) {
    const others = await db.getAll("designs");
    if (!others.some((row) => row.design.logo?.assetId === logo.id)) {
      await db.delete("logos", logo.id);
    }
  }
  await refresh();
  return logo;
}

export async function restoreDesign(saved: SavedDesign, logo: StoredLogo | undefined) {
  const db = await openSavedDb();
  if (logo) await db.put("logos", logo);
  await db.put("designs", saved);
  await refresh();
}

/**
 * A logo that cannot be redrawn is dropped, and the design opens without one. A design already
 * saved, content included, is not added again: it returns `undefined`.
 */
export async function importDesign(
  { name, design, logo: sent, content }: DesignFile,
  fallbackName: string,
): Promise<SavedDesign | undefined> {
  const logo = sent && (await cleanLogo(sent));
  const source: DesignSource = { ...(logo ? { design, logo } : { design }), content };
  if (await findSaved(source)) return undefined;
  return addDesign(name ?? fallbackName, source);
}
