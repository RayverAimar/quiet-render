import {
  type Design,
  LOGO_DEFAULTS,
  LOGO_SHAPES,
  type LogoShape,
  MIN_LOGO_RATIO,
} from "@quiet-render/render";
import { type ChangeEvent, useDeferredValue, useMemo, useRef, useState } from "react";
import { registerLogo } from "../../../design/logoAssets";
import { purposeOf } from "../../../design/output";
import {
  LOGO_ACCEPT,
  LogoFileError,
  type LogoProblem,
  processLogo,
} from "../../../design/processLogo";
import { formatPercent } from "../../../i18n/define";
import { useT } from "../../../i18n/locale";
import { Button, Collapse, Notice, Slider, Switch, TileGroup } from "../../../ui";
import { useSession } from "../editor/session";
import { useEditor } from "../editor/useEditor";
import { useUndoToast } from "../editor/useUndoToast";
import { style as messages } from "../messages/style";
import { usePreviewOptions } from "../preview/peek";
import { LOGO_GLYPHS } from "./glyphs";
import { modulesLabel, SHAPE_LABELS } from "./labels";
import { fitLogo, makeRoom, placeLogo } from "./logoRoom";
import { Section } from "./Section";
import { shapeOptions } from "./shapeOptions";

const INITIAL_RATIO = 0.2;

const withLogoShape = (design: Design, shape: LogoShape): Design =>
  design.logo ? { ...design, logo: { ...design.logo, shape } } : design;

const ROOM_REFUSALS = {
  "no-content": messages.keys.logoMakeRoomNeedsContent,
  "at-max": messages.keys.logoRoomAtMax,
  "no-gain": messages.keys.logoRoomNoGain,
} as const;

const PROBLEMS = {
  unsupported: messages.keys.logoUnsupported,
  too_large: messages.keys.logoTooLarge,
  unreadable: messages.keys.logoUnreadable,
} as const satisfies Record<LogoProblem, unknown>;

function LogoUpload() {
  const t = useT();
  const { design, output, change, logo } = useEditor();
  const undoToast = useUndoToast();
  const { payload } = useSession();
  const input = useRef<HTMLInputElement>(null);
  const [problem, setProblem] = useState<LogoProblem>();
  const [grownTo, setGrownTo] = useState<number>();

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
      setGrownTo(placed.grownTo);
      if (placed.grownTo !== undefined) {
        undoToast(t(messages.keys.logoRoomAuto, { version: placed.grownTo }), "logo");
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
      {design.logo && grownTo !== undefined && design.minVersion === grownTo && (
        <Notice tone="info">{t(messages.keys.logoRoomAuto, { version: grownTo })}</Notice>
      )}
    </div>
  );
}

function LogoControls() {
  const t = useT();
  const { design, output, change } = useEditor();
  const undoToast = useUndoToast();
  const { payload, qr } = useSession();
  const { logo } = design;
  const purpose = purposeOf(output);
  // Searching a few versions per keystroke of a slider drag would stall it; the answer can lag.
  const settled = useDeferredValue(design);
  const room = useMemo(() => makeRoom(settled, payload, purpose), [settled, payload, purpose]);
  const previewShape = usePreviewOptions(LOGO_SHAPES, (shape) => withLogoShape(design, shape));
  if (!logo) return null;
  const budget = qr.info?.logoRoom;
  const maxRatio = budget?.maxRatio ?? logo.sizeRatio;
  const percent = (ratio: number) => Math.round(ratio * 100);

  function grow(): void {
    if (room.kind !== "grown") return;
    change(() => room.design);
    undoToast(
      t(messages.keys.logoRoomMade, {
        from: room.from,
        to: room.to,
        modules: 17 + 4 * room.to,
        size: formatPercent(t.locale, room.sizeRatio),
      }),
      "logo",
    );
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
        <Button
          icon="plus"
          onClick={grow}
          tooltipSide="bottom"
          disabledReason={room.kind === "grown" ? undefined : t(ROOM_REFUSALS[room.kind])}
        >
          {t(messages.keys.logoMakeRoom)}
        </Button>
        <p className="style-note">
          {t(room.kind === "grown" ? messages.keys.logoMakeRoomHint : ROOM_REFUSALS[room.kind])}
        </p>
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
      <Section title={t(messages.keys.logoShape)}>
        <TileGroup
          label={t(messages.keys.logoShape)}
          className="style-shapes style-shapes--three"
          options={shapeOptions(t, LOGO_SHAPES, LOGO_GLYPHS, SHAPE_LABELS)}
          value={logo.shape}
          onPreview={previewShape}
          onValueChange={(shape) => change((current) => withLogoShape(current, shape))}
        />
      </Section>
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
      {budget?.alignmentCovered && (
        <Notice tone="caution">{t(messages.keys.logoAlignmentRisk)}</Notice>
      )}
    </>
  );
}

export function LogoTab() {
  const { design } = useEditor();
  return (
    <div className="style-stack">
      <LogoUpload />
      <Collapse open={design.logo !== null}>
        <div className="style-stack">
          <LogoControls />
        </div>
      </Collapse>
    </div>
  );
}
