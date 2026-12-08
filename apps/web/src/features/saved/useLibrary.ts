import { useEffect, useMemo } from "react";
import { hrefFor } from "../../app/router";
import { download } from "../../export/deliver";
import { fileStem } from "../../export/fileName";
import { plural, type Translate } from "../../i18n/catalog";
import type { MessageKey } from "../../i18n/define";
import { useT } from "../../i18n/locale";
import { app } from "../../i18n/messages/app";
import { useStore } from "../../lib/store";
import { showToast } from "../../ui";
import { openInCreate } from "../share/open";
import type { SavedDesign } from "./db";
import {
  type FileFailure,
  MAX_FILE_BYTES,
  type ParsedFile,
  parseDesignFile,
  serializeDesignFile,
  serializeLibraryFile,
} from "./designFile";
import {
  addDesign,
  type DesignSource,
  findSaved,
  importDesign,
  type Library,
  library,
  refresh,
  removeDesign,
  renameDesign,
  restoreDesign,
  withLogo,
  withLogoAndContent,
} from "./library";
import messages from "./messages";

export function useLibrary(): Library {
  useEffect(() => {
    void refresh();
  }, []);
  return useStore(library);
}

async function readDesignFile(file: File): Promise<ParsedFile> {
  if (file.size > MAX_FILE_BYTES) return { ok: false, reason: "too_large" };
  return parseDesignFile(await file.text());
}

const FAILURE_KEYS: Readonly<Record<FileFailure, MessageKey>> = {
  unreadable: messages.keys.failUnreadable,
  not_design: messages.keys.failNotDesign,
  newer: messages.keys.failNewer,
  too_large: messages.keys.failTooLarge,
};

const NAMED_FAILURES = 3;

interface SaveOptions {
  readonly name: string;
  /** Adds a way to the library to the confirmation. */
  readonly fromEditor?: boolean;
}

export interface DesignActions {
  save(source: DesignSource, options: SaveOptions): void;
  open(saved: SavedDesign): void;
  rename(saved: SavedDesign, name: string): void;
  duplicate(saved: SavedDesign): void;
  remove(saved: SavedDesign): void;
  exportFile(saved: SavedDesign): void;
  exportLibrary(): void;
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
    save: (source, { name, fromEditor = false }) =>
      attempt(async () => {
        const existing = await findSaved(source);
        const saved = existing ?? (await addDesign(name, source));
        const done = source.content ? messages.keys.savedWithContent : messages.keys.saved;
        showToast({
          message: t(existing ? messages.keys.alreadySaved : done, { name: saved.name }),
          key: "saved",
          ...(fromEditor && {
            action: { label: t(messages.keys.view), run: () => location.assign(hrefFor("/saved")) },
          }),
        });
      }),
    open: (saved) =>
      attempt(async () =>
        openInCreate(await withLogo(saved), { notice: "saved", content: saved.content }),
      ),
    rename: (saved, name) => attempt(() => renameDesign(saved.id, name)),
    duplicate: (saved) =>
      attempt(async () => {
        await addDesign(
          t(messages.keys.copyName, { name: saved.name }),
          await withLogoAndContent(saved),
        );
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
        const text = serializeDesignFile({
          name: saved.name,
          ...(await withLogoAndContent(saved)),
        });
        download(new Blob([text], { type: "application/json" }), `${fileStem(saved.name)}.json`);
      }),
    exportLibrary: () =>
      attempt(async () => {
        const current = library.get();
        if (current.status !== "ready" || current.designs.length === 0) return;
        const files = await Promise.all(
          current.designs.map(async (saved) => ({
            name: saved.name,
            ...(await withLogoAndContent(saved)),
          })),
        );
        download(
          new Blob([serializeLibraryFile(files)], { type: "application/json" }),
          "quiet-render-designs.json",
        );
      }),
    importFiles: (files) =>
      attempt(async () => {
        const before = designCount();
        let imported = 0;
        let repeated = 0;
        let skipped = 0;
        const failed: string[] = [];
        for (const file of files) {
          const parsed = await readDesignFile(file);
          if (!parsed.ok) {
            failed.push(t(FAILURE_KEYS[parsed.reason], { file: file.name }));
            continue;
          }
          skipped += parsed.skipped;
          for (const design of parsed.designs) {
            const added = await importDesign(design, nameAt(before + imported + 1));
            if (added) imported++;
            else repeated++;
          }
        }
        const { keys } = messages;
        const named = failed.slice(0, NAMED_FAILURES);
        if (failed.length > named.length) {
          named.push(t(keys.failMore, { count: failed.length - named.length }));
        }
        const parts = [
          imported > 0 && plural(t, imported, keys.importedOne, keys.importedOther),
          repeated > 0 && plural(t, repeated, keys.repeatedOne, keys.repeatedOther),
          skipped > 0 && plural(t, skipped, keys.skippedOne, keys.skippedOther),
          ...named,
        ].filter(Boolean);
        if (parts.length === 0) return;
        showToast({
          message: parts.join(" "),
          ...(failed.length > 0 && { sticky: true, dismissLabel: t(app.keys.close) }),
        });
      }),
  };
}

/** Every action reports through a toast; a failed one says so instead of failing silently. */
export function useDesignActions(): DesignActions {
  const t = useT();
  return useMemo(() => designActions(t), [t]);
}
