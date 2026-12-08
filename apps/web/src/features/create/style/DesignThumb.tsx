import type { Design } from "@quiet-render/render";
import { useState } from "react";
import { purposeOf } from "../../../design/output";
import { useSvgUrl } from "../../../engine/renderCache";
import { useQr } from "../../../engine/useQr";
import { cx } from "../../../lib/cx";
import { useSession } from "../editor/session";
import { useEditor } from "../editor/useEditor";
import { SAMPLE_PAYLOAD as SAMPLE } from "../preview/sample";
import "./style.css";

/** A live picture of `design` drawn with the person's content and logo; `design` must be memoized. */
export function DesignThumb({ design }: { readonly design: Design }) {
  const { payload, qr: main } = useSession();
  const { logo, output } = useEditor();
  // The thumbnails share the engine worker with the main preview, which must not queue behind them.
  const options = { logo, purpose: purposeOf(output), paused: main.status === "rendering" };
  const own = useQr(main.status === "too_long" ? SAMPLE : payload || SAMPLE, design, options);
  // A design with more error correction can overflow where the current one fits.
  const sample = useQr(own.status === "too_long" ? SAMPLE : "", design, options);
  const svg = (own.status === "too_long" ? sample : own).svg;
  // One already drawn shows at once on reopening; only a new one fades in.
  const [arrives] = useState(svg === undefined);
  const url = useSvgUrl(svg);
  return (
    <span className="style-thumb">
      {url && (
        <img
          src={url}
          alt=""
          className={cx("style-thumb__code", arrives && "style-thumb__code--arrives")}
        />
      )}
    </span>
  );
}
