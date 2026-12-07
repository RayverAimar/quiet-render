import type { Design, Purpose } from "@quiet-render/render";
import type { LogoImage } from "../../../engine/protocol";
import { useQr } from "../../../engine/useQr";
import { useObjectUrl } from "../../../lib/useObjectUrl";
import { CodeImage } from "../../../ui";

interface QrThumbProps {
  readonly payload: string;
  readonly design: Design;
  readonly purpose: Purpose;
  readonly logo: LogoImage | undefined;
  readonly alt: string;
  readonly size?: "sm" | "md";
}

/** A small live render of one row, drawn by the engine worker. */
export function QrThumb({ payload, design, purpose, logo, alt, size = "sm" }: QrThumbProps) {
  const qr = useQr(payload, design, { purpose, logo });
  const src = useObjectUrl(qr.svg);
  return (
    <span className={`batch-thumb batch-thumb--${size}`} data-status={qr.status}>
      {src && <CodeImage design={design} src={src} alt={alt} />}
    </span>
  );
}
