import { pixelSize } from "../../../design/output";
import type { QrInfo } from "../../../engine/protocol";
import { formatNumber } from "../../../i18n/define";
import { useT } from "../../../i18n/locale";
import { useEditor } from "../editor/useEditor";
import messages from "../messages";
import "./preview.css";

/** The symbol's measurements, as a print shop would ask for them. */
export function SpecSheet({ info }: { readonly info: QrInfo }) {
  const t = useT();
  const { output } = useEditor();
  const rows = [
    [t(messages.keys.specVersion), String(info.version)],
    [t(messages.keys.specModules), `${info.modules} × ${info.modules}`],
    [t(messages.keys.specEcl), info.ecl],
    [
      t(messages.keys.specFile),
      output.unit === "cm"
        ? t(messages.keys.specFileCm, { cm: formatNumber(t.locale, output.cm) })
        : t(messages.keys.specFilePx, { px: pixelSize(output).width }),
    ],
  ] as const;
  return (
    <dl className="create-spec">
      {rows.map(([label, value]) => (
        <div key={label} className="create-spec__row">
          <dt>{label}</dt>
          <dd className="num">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
