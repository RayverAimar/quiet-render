import type { Design } from "@quiet-render/render";
import { type DBSchema, type IDBPDatabase, openDB } from "idb";
import type { LogoAsset } from "../create/editor/logoAssets";

export interface SavedDesign {
  readonly id: string;
  readonly name: string;
  readonly design: Design;
  /** SVG of the design with sample content. */
  readonly thumbnail: string;
  readonly createdAt: number;
  readonly updatedAt: number;
}

/** Keyed by a hash of the image, so designs that share a logo store it once. */
export interface StoredLogo extends LogoAsset {
  readonly id: string;
}

interface SavedSchema extends DBSchema {
  designs: { key: string; value: SavedDesign };
  logos: { key: string; value: StoredLogo };
}

export type SavedDb = IDBPDatabase<SavedSchema>;

let opening: Promise<SavedDb> | undefined;

export function openSavedDb(): Promise<SavedDb> {
  opening ??= openDB<SavedSchema>("quiet-render", 1, {
    upgrade(db) {
      db.createObjectStore("designs", { keyPath: "id" });
      db.createObjectStore("logos", { keyPath: "id" });
    },
  }).catch((error: unknown) => {
    opening = undefined;
    throw error;
  });
  return opening;
}
