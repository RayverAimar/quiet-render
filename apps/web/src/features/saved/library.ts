import { type Design, parseDesign } from "@quiet-render/render";
import { createStore } from "../../lib/store";
import { cleanLogo } from "../create/style/processLogo";
import type { CurrentDesign } from "../share/createState";
import { openSavedDb, type SavedDesign, type StoredLogo } from "./db";
import { cleanName, type DesignFile } from "./designFile";
import { renderThumbnail } from "./thumbnail";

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
      return parsed.ok && name ? [{ ...row, name, design: parsed.design }] : [];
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

/** Adds a design, storing its logo (once) and a thumbnail. */
export async function addDesign(
  name: string,
  { design, logo }: CurrentDesign,
): Promise<SavedDesign> {
  const db = await openSavedDb();
  let stored = design.logo && logo ? design : { ...design, logo: null };
  if (stored.logo && logo) {
    const id = await logoId(logo.uri);
    await db.put("logos", { ...logo, id });
    stored = { ...stored, logo: { ...stored.logo, assetId: id } };
  }
  const now = Date.now();
  const saved: SavedDesign = {
    id: crypto.randomUUID(),
    name,
    design: stored,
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

/** A logo that cannot be redrawn is dropped, and the design opens without one. */
export async function importDesign(
  { name, design, logo: sent }: DesignFile,
  fallbackName: string,
): Promise<SavedDesign> {
  const logo = sent && (await cleanLogo(sent));
  return addDesign(name ?? fallbackName, logo ? { design, logo } : { design });
}
