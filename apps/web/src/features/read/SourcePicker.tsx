import { type ReactNode, useRef } from "react";
import { useT } from "../../i18n/locale";
import { cx } from "../../lib/cx";
import { Button } from "../../ui";
import messages from "./messages";
import { cameraSupported } from "./useCamera";
import { useImageDrop } from "./useImageDrop";

interface SourcePickerProps {
  readonly onImage: (image: Blob) => void;
  readonly onCamera: () => void;
  /** The live camera, shown instead of the buttons while it runs. */
  readonly camera?: ReactNode;
  /** Progress and problems, under everything else. */
  readonly children?: ReactNode;
  /** Takes focus on mount, for coming back from a result. */
  readonly focusUpload?: boolean;
}

/** Where the code comes from: a file, a pasted or dropped image, or the camera. */
export function SourcePicker({
  onImage,
  onCamera,
  camera,
  children,
  focusUpload = false,
}: SourcePickerProps) {
  const t = useT();
  const { keys } = messages;
  const input = useRef<HTMLInputElement>(null);
  const drop = useImageDrop(onImage);
  return (
    <section
      className={cx("read-source", drop.over && "read-source--over")}
      aria-labelledby="read-source-title"
      {...drop.targetProps}
    >
      <h2 id="read-source-title" className="read-source__title">
        {t(keys.sourceTitle)}
      </h2>
      {camera ?? (
        <div className="read-source__actions">
          <Button
            variant="primary"
            icon="upload"
            autoFocus={focusUpload}
            onClick={() => input.current?.click()}
          >
            {t(keys.upload)}
          </Button>
          {cameraSupported() && (
            <Button icon="scan" onClick={onCamera}>
              {t(keys.camera)}
            </Button>
          )}
        </div>
      )}
      <input
        ref={input}
        type="file"
        accept="image/*,.svg"
        hidden
        aria-label={t(keys.upload)}
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = "";
          if (file) onImage(file);
        }}
      />
      <p className="read-source__hint">{t(drop.over ? keys.dropActive : keys.dropHint)}</p>
      <p className="read-source__hint">{t(keys.cameraNote)}</p>
      {children}
    </section>
  );
}
