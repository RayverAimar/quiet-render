import { LOGO_DEFAULTS, LOGO_SHAPES, MIN_LOGO_RATIO } from "@quiet-render/render";
import { type ChangeEvent, useRef, useState } from "react";
import { formatPercent } from "../../../i18n/define";
import { useT } from "../../../i18n/locale";
import { Button, Notice, Slider, Switch, showToast, TileGroup } from "../../../ui";
import { registerLogo } from "../editor/logoAssets";
import { purposeOf } from "../editor/output";
import { useSession } from "../editor/session";
import { useEditor } from "../editor/useEditor";
import { style as messages } from "../messages/style";
import { LOGO_GLYPHS } from "./glyphs";
import { modulesLabel, SHAPE_LABELS } from "./labels";
import { fitLogo, makeRoom, placeLogo } from "./logoRoom";
import { LOGO_ACCEPT, LogoFileError, type LogoProblem, processLogo } from "./processLogo";
import { shapeOptions } from "./shapeOptions";

const INITIAL_RATIO = 0.2;

const PROBLEMS = {
  unsupported: messages.keys.logoUnsupported,
  too_large: messages.keys.logoTooLarge,
  unreadable: messages.keys.logoUnreadable,
} as const satisfies Record<LogoProblem, unknown>;

function LogoUpload() {
  const t = useT();
  const { design, output, change, undo, logo } = useEditor();
  const { payload } = useSession();
  const input = useRef<HTMLInputElement>(null);
  const [problem, setProblem] = useState<LogoProblem>();

  async function onFile(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = event.target.files?.[0];
    // Picking the same file again must fire a change.
    event.target.value = "";
    if (!file) return;
    try {
      const assetId = registerLogo(await processLogo(file));
      setProblem(undefined);
      const purpose = purposeOf(output);
      if (design.logo) {
        change((current) => {
          const logo = current.logo && { ...current.logo, assetId };
          return fitLogo({ ...current, logo }, payload, purpose);
        });
        return;
      }
      const logo = { sizeRatio: INITIAL_RATIO, clearModules: true, ...LOGO_DEFAULTS, assetId };
      const placed = placeLogo({ ...design, logo }, payload, purpose);
      change(() => placed.design);
      if (placed.grownTo !== undefined) {
        showToast({
          message: t(messages.keys.logoRoomAuto, {
            version: placed.grownTo,
            size: formatPercent(t.locale, placed.design.logo?.sizeRatio ?? 0),
          }),
          action: { label: t(messages.keys.undo), run: undo },
          undoable: true,
          key: "logo",
        });
      }
    } catch (error) {
      setProblem(error instanceof LogoFileError ? error.problem : "unreadable");
    }
  }

  return (
    <div className="style-logo">
      {logo && (
        <img className="style-logo__image" src={logo.uri} alt={t(messages.keys.logoPreviewAlt)} />
      )}
      <div className="style-logo__actions">
        <Button icon="upload" onClick={() => input.current?.click()}>
          {t(design.logo ? messages.keys.logoReplace : messages.keys.logoUpload)}
        </Button>
        {design.logo && (
          <Button
            variant="ghost"
            icon="trash"
            onClick={() => change((current) => ({ ...current, logo: null }))}
          >
            {t(messages.keys.logoRemove)}
          </Button>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept={LOGO_ACCEPT}
        className="ui-visually-hidden"
        tabIndex={-1}
        aria-label={t(messages.keys.logoUpload)}
        onChange={(event) => void onFile(event)}
      />
      {problem ? (
        <Notice tone="danger">{t(PROBLEMS[problem])}</Notice>
      ) : (
        <p className="style-note">{t(messages.keys.logoHint)}</p>
      )}
    </div>
  );
}

function LogoControls() {
  const t = useT();
  const { design, change } = useEditor();
  const { payload, qr } = useSession();
  const { logo } = design;
  if (!logo) return null;
  const room = qr.info?.logoRoom;
  const maxRatio = room?.maxRatio ?? logo.sizeRatio;
  const percent = (ratio: number) => Math.round(ratio * 100);

  function grow(): void {
    const grown = makeRoom(design, payload, maxRatio);
    if (!grown) {
      showToast({ message: t(messages.keys.logoRoomNone), key: "logo" });
      return;
    }
    change(() => grown.design);
    showToast({
      message: t(messages.keys.logoRoomMade, {
        version: grown.version,
        size: formatPercent(t.locale, grown.sizeRatio),
      }),
      key: "logo",
    });
  }

  return (
    <>
      <Slider
        label={t(messages.keys.logoSize)}
        hint={
          maxRatio < MIN_LOGO_RATIO
            ? t(messages.keys.logoNoRoom)
            : t(messages.keys.logoSizeHint, { max: formatPercent(t.locale, maxRatio) })
        }
        min={percent(MIN_LOGO_RATIO)}
        max={Math.max(percent(MIN_LOGO_RATIO), Math.floor(maxRatio * 100))}
        disabled={maxRatio < MIN_LOGO_RATIO}
        value={percent(logo.sizeRatio)}
        format={(value) => formatPercent(t.locale, value / 100)}
        onValueChange={(value) =>
          change(
            (current) =>
              current.logo
                ? { ...current, logo: { ...current.logo, sizeRatio: value / 100 } }
                : current,
            "logo-size",
          )
        }
      />
      <div className="style-action">
        <Button icon="plus" onClick={grow} disabled={payload === ""}>
          {t(messages.keys.logoMakeRoom)}
        </Button>
        <p className="style-note">{t(messages.keys.logoMakeRoomHint)}</p>
      </div>
      <Slider
        label={t(messages.keys.logoPadding)}
        min={0}
        max={4}
        step={0.5}
        value={logo.padding}
        format={(value) => modulesLabel(t, value)}
        onValueChange={(padding) =>
          change(
            (current) =>
              current.logo ? { ...current, logo: { ...current.logo, padding } } : current,
            "logo-padding",
          )
        }
      />
      <TileGroup
        label={t(messages.keys.logoShape)}
        options={shapeOptions(t, LOGO_SHAPES, LOGO_GLYPHS, SHAPE_LABELS)}
        value={logo.shape}
        onValueChange={(shape) =>
          change((current) =>
            current.logo ? { ...current, logo: { ...current.logo, shape } } : current,
          )
        }
      />
      <Switch
        label={t(messages.keys.logoClear)}
        hint={t(messages.keys.logoClearHint)}
        checked={logo.clearModules}
        onCheckedChange={(clearModules) =>
          change((current) =>
            current.logo ? { ...current, logo: { ...current.logo, clearModules } } : current,
          )
        }
      />
      {design.ecl === "auto" && <Notice tone="info">{t(messages.keys.logoAutoEcl)}</Notice>}
      {room?.alignmentCovered && (
        <Notice tone="caution">{t(messages.keys.logoAlignmentRisk)}</Notice>
      )}
    </>
  );
}

export function LogoTab() {
  return (
    <div className="style-stack">
      <LogoUpload />
      <LogoControls />
    </div>
  );
}
