import type { Design } from "@quiet-render/render";
import { formatNumber } from "../../../i18n/define";
import { useT } from "../../../i18n/locale";
import { Notice, SegmentedControl, Select, Slider } from "../../../ui";
import {
  cappedDpi,
  OUTPUT_LIMITS,
  type OutputSettings,
  pixelSize,
  widthMm,
} from "../editor/output";
import { useSession } from "../editor/session";
import { useEditor } from "../editor/useEditor";
import { style as messages } from "../messages/style";
import { modulesLabel } from "./labels";
import { NumberField } from "./NumberField";
import { Section } from "./Section";

const MIN_QUIET_ZONE = 4;
const MASKS = [0, 1, 2, 3, 4, 5, 6, 7] as const;

type Ecl = Design["ecl"];

function OutputSize() {
  const t = useT();
  const { output, setOutput } = useEditor();
  const capped = cappedDpi(output);
  const units: readonly { value: OutputSettings["unit"]; label: string }[] = [
    { value: "px", label: t(messages.keys.unitPx) },
    { value: "cm", label: t(messages.keys.unitCm) },
  ];
  return (
    <Section title={t(messages.keys.outputSize)}>
      <SegmentedControl
        label={t(messages.keys.unit)}
        options={units}
        value={output.unit}
        onValueChange={(unit) => setOutput({ unit })}
        block
      />
      <div className="style-pair">
        {output.unit === "px" ? (
          <NumberField
            label={t(messages.keys.widthPx)}
            integer
            {...OUTPUT_LIMITS.px}
            value={output.px}
            onValueChange={(px) => setOutput({ px }, "output-px")}
          />
        ) : (
          <NumberField
            label={t(messages.keys.widthCm)}
            {...OUTPUT_LIMITS.cm}
            value={output.cm}
            onValueChange={(cm) => setOutput({ cm }, "output-cm")}
          />
        )}
        <NumberField
          label={t(messages.keys.dpi)}
          integer
          {...OUTPUT_LIMITS.dpi}
          value={output.dpi}
          onValueChange={(dpi) => setOutput({ dpi }, "output-dpi")}
        />
      </div>
      <p className="style-note">
        {output.unit === "px"
          ? t(messages.keys.outputPxSummary, {
              dpi: output.dpi,
              cm: formatNumber(t.locale, Math.round(widthMm(output)) / 10),
            })
          : t(messages.keys.outputCmSummary, { px: pixelSize(output).width })}
      </p>
      {capped !== undefined && (
        <Notice tone="caution">
          {t(messages.keys.outputDpiCapped, {
            cm: output.cm,
            dpi: capped,
            max: OUTPUT_LIMITS.px.max,
          })}
        </Notice>
      )}
      <NumberField
        label={t(messages.keys.pdfMargin)}
        {...OUTPUT_LIMITS.marginMm}
        value={output.marginMm}
        onValueChange={(marginMm) => setOutput({ marginMm }, "output-margin")}
      />
    </Section>
  );
}

export function AdvancedTab() {
  const t = useT();
  const { design, change } = useEditor();
  const { info } = useSession().qr;
  const eclOptions: readonly { value: Ecl; label: string }[] = [
    { value: "auto", label: t(messages.keys.eclAuto) },
    { value: "L", label: t(messages.keys.eclL) },
    { value: "M", label: t(messages.keys.eclM) },
    { value: "Q", label: t(messages.keys.eclQ) },
    { value: "H", label: t(messages.keys.eclH) },
  ];
  const maskOptions = [
    { value: "auto", label: t(messages.keys.maskAuto) },
    ...MASKS.map((mask) => ({ value: String(mask), label: t(messages.keys.maskNumber, { mask }) })),
  ];
  return (
    <div className="style-stack">
      <Select
        label={t(messages.keys.ecl)}
        hint={info && t(messages.keys.eclInUse, { level: info.ecl })}
        options={eclOptions}
        value={design.ecl}
        onValueChange={(ecl) => change((current) => ({ ...current, ecl }))}
      />
      <Slider
        label={t(messages.keys.quietZone)}
        hint={design.quietZone >= MIN_QUIET_ZONE ? t(messages.keys.quietZoneHint) : undefined}
        error={design.quietZone < MIN_QUIET_ZONE ? t(messages.keys.quietZoneLow) : undefined}
        min={0}
        max={16}
        value={design.quietZone}
        format={(value) => modulesLabel(t, value)}
        onValueChange={(quietZone) =>
          change((current) => ({ ...current, quietZone }), "quiet-zone")
        }
      />
      <Select
        label={t(messages.keys.mask)}
        options={maskOptions}
        value={String(design.mask)}
        onValueChange={(value) =>
          change((current) => ({
            ...current,
            mask: MASKS.find((mask) => String(mask) === value) ?? "auto",
          }))
        }
      />
      <Slider
        label={t(messages.keys.minVersion)}
        hint={
          info && t(messages.keys.minVersionHint, { version: info.version, modules: info.modules })
        }
        min={1}
        max={40}
        value={design.minVersion}
        onValueChange={(minVersion) =>
          change((current) => ({ ...current, minVersion }), "min-version")
        }
      />
      <OutputSize />
    </div>
  );
}
