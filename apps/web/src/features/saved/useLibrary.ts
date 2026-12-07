import { useEffect, useMemo } from "react";
import { hrefFor } from "../../app/router";
import type { Translate } from "../../i18n/catalog";
import { useT } from "../../i18n/locale";
import { useStore } from "../../lib/store";
import { showToast } from "../../ui";
import { download } from "../create/export/deliver";
import { fileStem } from "../create/export/fileName";
import type { CurrentDesign } from "../share/createState";
import { openInCreate } from "../share/open";
import type { SavedDesign } from "./db";
import { MAX_FILE_BYTES, parseDesignFile, serializeDesignFile } from "./designFile";
import {
  addDesign,
  importDesign,
  type Library,
  library,
  refresh,
  removeDesign,
  renameDesign,
  restoreDesign,
  withLogo,
} from "./library";
import messages from "./messages";

export function useLibrary(): Library {
  useEffect(() => {
    void refresh();
  }, []);
  return useStore(library);
}

async function readDesignFile(file: File) {
  return file.size <= MAX_FILE_BYTES ? parseDesignFile(await file.text()) : undefined;
}

export interface DesignActions {
  /** `fromEditor` adds a way to the library to the confirmation. */
  save(source: CurrentDesign, fromEditor?: boolean): void;
  open(saved: SavedDesign): void;
  rename(saved: SavedDesign, name: string): void;
  duplicate(saved: SavedDesign): void;
  remove(saved: SavedDesign): void;
  exportFile(saved: SavedDesign): void;
  importFiles(files: readonly File[]): void;
}

function designCount(): number {
  const current = library.get();
  return current.status === "ready" ? current.designs.length : 0;
}

function designActions(t: Translate): DesignActions {
  const nameAt = (count: number) => t(messages.keys.defaultName, { count });

  function attempt(task: () => Promise<void>): void {
    task().catch(() => showToast({ message: t(messages.keys.failed) }));
  }

  return {
    save: (source, fromEditor = false) =>
      attempt(async () => {
        const saved = await addDesign(nameAt(designCount() + 1), source);
        showToast({
          message: t(messages.keys.saved, { name: saved.name }),
          key: "saved",
          ...(fromEditor && {
            action: { label: t(messages.keys.view), run: () => location.assign(hrefFor("/saved")) },
          }),
        });
      }),
    open: (saved) => attempt(async () => openInCreate(await withLogo(saved), { notice: "saved" })),
    rename: (saved, name) => attempt(() => renameDesign(saved.id, name)),
    duplicate: (saved) =>
      attempt(async () => {
        await addDesign(t(messages.keys.copyName, { name: saved.name }), await withLogo(saved));
      }),
    remove: (saved) =>
      attempt(async () => {
        const logo = await removeDesign(saved);
        showToast({
          message: t(messages.keys.deleted, { name: saved.name }),
          action: {
            label: t(messages.keys.undo),
            run: () => attempt(() => restoreDesign(saved, logo)),
          },
          undoable: true,
          key: "deleted",
        });
      }),
    exportFile: (saved) =>
      attempt(async () => {
        const text = serializeDesignFile({ name: saved.name, ...(await withLogo(saved)) });
        download(new Blob([text], { type: "application/json" }), `${fileStem(saved.name)}.json`);
      }),
    importFiles: (files) =>
      attempt(async () => {
        const before = designCount();
        let imported = 0;
        let failed = 0;
        for (const file of files) {
          const parsed = await readDesignFile(file);
          if (parsed) {
            await importDesign(parsed, nameAt(before + imported + 1));
            imported++;
          } else {
            failed++;
          }
        }
        if (imported > 0) showToast({ message: t(messages.keys.imported, { count: imported }) });
        if (failed > 0) showToast({ message: t(messages.keys.importFailed, { count: failed }) });
      }),
  };
}

/** Every action reports through a toast; a failed one says so instead of failing silently. */
export function useDesignActions(): DesignActions {
  const t = useT();
  return useMemo(() => designActions(t), [t]);
}
