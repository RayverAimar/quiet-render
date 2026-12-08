import { type ChangeEvent, useEffect, useRef, useState } from "react";
import { readRememberedContent } from "../../content/remember";
import { type CurrentDesign, readCurrentDesign } from "../../design/persistence";
import { useT } from "../../i18n/locale";
import { ActionGroup, Button, EmptyState, Notice, Page } from "../../ui";
import { ShareDialog } from "../share/ShareDialog";
import type { SharedContent } from "../share/shared";
import { type CardAction, DesignCard } from "./DesignCard";
import type { SavedDesign } from "./db";
import { withLogo } from "./library";
import messages from "./messages";
import { route } from "./messages/route";
import { RenameDialog } from "./RenameDialog";
import { SaveDialog } from "./SaveDialog";
import { useDesignActions, useLibrary } from "./useLibrary";
import "./saved.css";

interface Sharing {
  readonly source: CurrentDesign;
  readonly current: boolean;
  readonly content?: SharedContent | undefined;
}

function shareCurrent(): Sharing {
  return { source: readCurrentDesign(), current: true, content: readRememberedContent() };
}

/**
 * After a delete, focus goes to the card that took the deleted one's place (or the one before
 * it), or to the page title when none is left, instead of falling to the body.
 */
function useFocusAfterDelete(designs: readonly SavedDesign[]) {
  const region = useRef<HTMLDivElement>(null);
  const pending = useRef<{ readonly id: SavedDesign["id"]; readonly index: number }>(undefined);

  useEffect(() => {
    const deleted = pending.current;
    if (!deleted || designs.some((design) => design.id === deleted.id)) return;
    pending.current = undefined;
    const cards = region.current?.querySelectorAll(".saved-card") ?? [];
    const card = cards[Math.min(deleted.index, cards.length - 1)];
    const target =
      card?.querySelector<HTMLElement>("button") ??
      region.current?.closest(".ui-page")?.querySelector<HTMLElement>(".ui-page__title");
    target?.focus();
  }, [designs]);

  return {
    region,
    expect(saved: SavedDesign): void {
      pending.current = { id: saved.id, index: designs.indexOf(saved) };
    },
  };
}

export default function SavedPage() {
  const t = useT();
  const library = useLibrary();
  const actions = useDesignActions();
  const input = useRef<HTMLInputElement>(null);
  const [renaming, setRenaming] = useState<SavedDesign>();
  const [sharing, setSharing] = useState<Sharing>();
  const [saving, setSaving] = useState<Sharing>();
  const available = library.status !== "unavailable";
  const focusAfterDelete = useFocusAfterDelete(library.status === "ready" ? library.designs : []);

  function onAction(saved: SavedDesign, action: CardAction): void {
    if (action === "rename") setRenaming(saved);
    else if (action === "duplicate") actions.duplicate(saved);
    else if (action === "export") actions.exportFile(saved);
    else if (action === "delete") {
      focusAfterDelete.expect(saved);
      actions.remove(saved);
    } else void withLogo(saved).then((source) => setSharing({ source, current: false }));
  }

  function onFiles(event: ChangeEvent<HTMLInputElement>): void {
    const files = [...(event.target.files ?? [])];
    // Picking the same file again must fire a change.
    event.target.value = "";
    if (files.length > 0) actions.importFiles(files);
  }

  return (
    <Page title={t(route.keys.title)} lead={t(messages.keys.lead)}>
      <ActionGroup>
        <Button
          variant="primary"
          icon="plus"
          disabled={!available}
          onClick={() => setSaving(shareCurrent())}
        >
          {t(messages.keys.saveCurrent)}
        </Button>
        <Button icon="link" onClick={() => setSharing(shareCurrent())}>
          {t(messages.keys.shareCurrent)}
        </Button>
        <Button
          icon="download"
          disabled={library.status !== "ready" || library.designs.length === 0}
          onClick={actions.exportLibrary}
        >
          {t(messages.keys.exportAll)}
        </Button>
        <Button icon="upload" disabled={!available} onClick={() => input.current?.click()}>
          {t(messages.keys.import)}
        </Button>
      </ActionGroup>
      <input
        ref={input}
        type="file"
        accept="application/json,.json"
        multiple
        className="ui-visually-hidden"
        tabIndex={-1}
        aria-label={t(messages.keys.importLabel)}
        onChange={onFiles}
      />

      <div ref={focusAfterDelete.region} className="saved-library">
        {library.status === "unavailable" && (
          <Notice tone="caution">{t(messages.keys.unavailable)}</Notice>
        )}
        {library.status === "ready" &&
          (library.designs.length === 0 ? (
            <EmptyState title={t(messages.keys.emptyTitle)} className="saved-empty">
              <p>{t(messages.keys.emptyBody)}</p>
            </EmptyState>
          ) : (
            <ul className="saved-grid">
              {library.designs.map((saved) => (
                <DesignCard
                  key={saved.id}
                  saved={saved}
                  onOpen={() => actions.open(saved)}
                  onAction={(action) => onAction(saved, action)}
                />
              ))}
            </ul>
          ))}
      </div>

      {renaming && (
        <RenameDialog
          name={renaming.name}
          onRename={(name) => actions.rename(renaming, name)}
          onClose={() => setRenaming(undefined)}
        />
      )}
      {saving && (
        <SaveDialog
          source={saving.source}
          content={saving.content}
          onClose={() => setSaving(undefined)}
        />
      )}
      {sharing && (
        <ShareDialog
          source={sharing.source}
          offerContent={sharing.current}
          content={sharing.content}
          onClose={() => setSharing(undefined)}
        />
      )}
    </Page>
  );
}
