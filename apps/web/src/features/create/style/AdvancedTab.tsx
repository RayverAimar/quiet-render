import type { Design } from "@quiet-render/render";
import { useT } from "../../../i18n/locale";
import { Select, Slider } from "../../../ui";
import { useSession } from "../editor/session";
import { useEditor } from "../editor/useEditor";
import { style as messages } from "../messages/style";
import { modulesLabel } from "./labels";

const MIN_QUIET_ZONE = 4;
const MASKS = [0, 1, 2, 3, 4, 5, 6, 7] as const;

type Ecl = Design["ecl"];

/** The settings a print shop might ask about. */
export function AdvancedTab() {
  const t = useT();
  const { design, change } = useEditor();
  const { info } = useSession().qr;
  const eclOptions: readonly { value: Ecl; label: string }[] = [
    { value: "auto", label: t(design.logo ? messages.keys.eclAutoLogo : messages.keys.eclAuto) },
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
        hint={[t(messages.keys.eclHint), info ? t(messages.keys.eclInUse, { level: info.ecl }) : ""]
          .filter(Boolean)
          .join(" ")}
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
          info &&
          [
            t(messages.keys.minVersionHint, { version: info.version, modules: info.modules }),
            design.logo && design.minVersion > 1 ? t(messages.keys.minVersionLogo) : "",
          ]
            .filter(Boolean)
            .join(" ")
        }
        min={1}
        max={40}
        value={design.minVersion}
        onValueChange={(minVersion) =>
          change((current) => ({ ...current, minVersion }), "min-version")
        }
      />
    </div>
  );
}
