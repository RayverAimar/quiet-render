import type { Design } from "@quiet-render/render";
import { useQr } from "../../../engine/useQr";
import { useObjectUrl } from "../../../lib/useObjectUrl";
import { useSession } from "../editor/session";
import { useEditor } from "../editor/useEditor";
import { SAMPLE_PAYLOAD as SAMPLE } from "../preview/sample";

/** A live picture of `design` drawn with the person's content and logo; `design` must be memoized. */
export function DesignThumb({ design }: { readonly design: Design }) {
  const { payload, qr: main } = useSession();
  const { logo } = useEditor();
  // The thumbnails share the engine worker with the main preview, which must not queue behind them.
  const options = { logo, paused: main.status === "rendering" };
  const own = useQr(main.status === "too_long" ? SAMPLE : payload || SAMPLE, design, options);
  // A design with more error correction can overflow where the current one fits.
  const sample = useQr(own.status === "too_long" ? SAMPLE : "", design, options);
  const src = useObjectUrl((own.status === "too_long" ? sample : own).svg);
  return (
    <span className="style-thumb">
      {src && <img src={src} alt="" className="style-thumb__code" />}
    </span>
  );
}
