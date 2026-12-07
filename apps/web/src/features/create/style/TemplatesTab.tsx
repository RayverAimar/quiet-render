import type { Design } from "@quiet-render/render";
import { PRESET_IDS, type PresetId } from "@quiet-render/render";
import { useMemo } from "react";
import { useT } from "../../../i18n/locale";
import { TileGroup } from "../../../ui";
import { useEditor } from "../editor/useEditor";
import { style as messages } from "../messages/style";
import { DesignThumb } from "./DesignThumb";
import { applyPreset, localizedPresets, matchingPreset, PRESET_LABELS } from "./presets";

function PresetThumb({ preset }: { readonly preset: Design }) {
  const placement = useEditor().design.logo;
  const styled = useMemo(() => ({ ...preset, logo: placement }), [preset, placement]);
  return <DesignThumb design={styled} />;
}

export function TemplatesTab() {
  const t = useT();
  const { design, change } = useEditor();
  const presets = useMemo(() => localizedPresets(t), [t]);
  const options = useMemo(
    () =>
      PRESET_IDS.map((id) => ({
        value: id,
        label: t(PRESET_LABELS[id]),
        visual: <PresetThumb preset={presets[id]} />,
      })),
    [t, presets],
  );
  return (
    <div className="style-stack">
      <p className="style-note">{t(messages.keys.templatesHint)}</p>
      <div className="style-templates">
        <TileGroup<PresetId | "custom">
          label={t(messages.keys.templates)}
          options={options}
          value={matchingPreset(design, presets) ?? "custom"}
          onValueChange={(id) => {
            if (id !== "custom") change((current) => applyPreset(current, presets[id]));
          }}
        />
      </div>
    </div>
  );
}
