import { PRESETS } from "@quiet-render/render";
import { useEffect, useRef, useState } from "react";
import { useT } from "../../../i18n/locale";
import { Button } from "../../../ui";
import { useEditor } from "../editor/useEditor";
import { style as messages } from "../messages/style";
import { hasCaption, withoutCaption } from "./frame";
import "./style.css";

const TEMPLATE_CAPTIONS = new Set(Object.values(PRESETS).map((preset) => preset.frame.text));

/** After the content type changes, asks whether the person's own caption still fits. */
export function CaptionReview({ type }: { readonly type: string }) {
  const t = useT();
  const { design, change } = useEditor();
  const text = design.frame.text.trim();
  const captioned = text !== "" && hasCaption(design);
  const [asked, setAsked] = useState<string>();
  const seen = useRef({ type, text });

  useEffect(() => {
    const before = seen.current;
    seen.current = { type, text };
    // A design opened together with its content brings a caption of its own.
    if (before.type === type || before.text !== text) return;
    const neutral =
      TEMPLATE_CAPTIONS.has(text) ||
      text === t(messages.keys.captionScan) ||
      text === t(messages.keys.captionTicket);
    setAsked(captioned && !neutral ? text : undefined);
  }, [type, text, captioned, t]);

  if (asked === undefined || asked !== text || !captioned) return null;
  return (
    <div className="caption-review" role="status" data-toast-avoid>
      <p className="caption-review__question">{t(messages.keys.captionReview, { text })}</p>
      <div className="caption-review__actions">
        <Button size="sm" variant="ghost" onClick={() => setAsked(undefined)}>
          {t(messages.keys.captionKeep)}
        </Button>
        <Button
          size="sm"
          icon="trash"
          onClick={() => {
            setAsked(undefined);
            change(withoutCaption);
          }}
        >
          {t(messages.keys.captionRemove)}
        </Button>
      </div>
    </div>
  );
}
