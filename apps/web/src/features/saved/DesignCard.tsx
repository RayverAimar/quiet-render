import { formatDate } from "../../i18n/define";
import { useT } from "../../i18n/locale";
import { useObjectUrl } from "../../lib/useObjectUrl";
import { Button, CodeImage, Menu, type MenuItem } from "../../ui";
import type { SavedDesign } from "./db";
import messages from "./messages";

export type CardAction = "rename" | "duplicate" | "share" | "export" | "delete";

interface DesignCardProps {
  readonly saved: SavedDesign;
  readonly onOpen: () => void;
  readonly onAction: (action: CardAction) => void;
}

export function DesignCard({ saved, onOpen, onAction }: DesignCardProps) {
  const t = useT();
  const src = useObjectUrl(saved.thumbnail || undefined);
  const date = formatDate(t.locale, saved.updatedAt, { dateStyle: "medium" });
  const items: readonly MenuItem<CardAction>[] = [
    { id: "rename", label: t(messages.keys.rename), icon: "pencil" },
    { id: "duplicate", label: t(messages.keys.duplicate), icon: "copy" },
    { id: "share", label: t(messages.keys.share), icon: "link" },
    { id: "export", label: t(messages.keys.export), icon: "download" },
    { id: "delete", label: t(messages.keys.delete), icon: "trash", danger: true },
  ];

  return (
    <li className="saved-card">
      <div className="saved-card__stage">
        {src && (
          <CodeImage
            design={saved.design}
            className="saved-card__thumb"
            src={src}
            alt={t(messages.keys.thumbnailAlt, { name: saved.name })}
          />
        )}
      </div>
      <div className="saved-card__meta">
        <h2 className="saved-card__name">{saved.name}</h2>
        <p className="saved-card__date">{t(messages.keys.updated, { date })}</p>
        <p className="saved-card__badge">
          {t(saved.content ? messages.keys.withContentBadge : messages.keys.styleOnlyBadge)}
        </p>
      </div>
      <div className="saved-card__actions">
        <Button onClick={onOpen}>{t(messages.keys.open)}</Button>
        <Menu
          label={t(messages.keys.more, { name: saved.name })}
          icon="more"
          items={items}
          onSelect={onAction}
          side="top"
        />
      </div>
    </li>
  );
}
