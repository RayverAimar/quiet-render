import { OUTPUT_LIMITS } from "../../../design/output";
import { useT } from "../../../i18n/locale";
import { NumberField } from "../../../ui";
import { useEditor } from "../editor/useEditor";
import { style as messages } from "../messages/style";

/** The width of the file, the same setting the download uses, in its current unit. */
export function SizeField() {
  const t = useT();
  const { output, setOutput } = useEditor();
  const hint = t(messages.keys.sizeHint);
  return output.unit === "px" ? (
    <NumberField
      label={t(messages.keys.widthPx)}
      hint={hint}
      integer
      {...OUTPUT_LIMITS.px}
      value={output.px}
      onValueChange={(px) => setOutput({ px }, "output-px")}
    />
  ) : (
    <NumberField
      label={t(messages.keys.widthCm)}
      hint={hint}
      {...OUTPUT_LIMITS.cm}
      value={output.cm}
      onValueChange={(cm) => setOutput({ cm }, "output-cm")}
    />
  );
}
