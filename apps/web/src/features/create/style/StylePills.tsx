import type { Design } from "@quiet-render/render";
import { type CSSProperties, type ReactNode, useMemo } from "react";
import type { Translate } from "../../../i18n/catalog";
import { useT } from "../../../i18n/locale";
import { cx } from "../../../lib/cx";
import { Icon } from "../../../ui";
import { useEditor } from "../editor/useEditor";
import { style as messages } from "../messages/style";
import { DesignThumb } from "./DesignThumb";
import { EYE_FRAME_GLYPHS } from "./glyphs";
import { FRAME_LABELS, SHAPE_LABELS } from "./labels";
import { paintColors } from "./paint";
import { PART_LABELS, STYLE_PARTS, type StylePart } from "./parts";
import { ShapeGlyph } from "./ShapeGlyph";
import "./style.css";

interface PillFace {
  readonly value?: string;
  readonly visual?: ReactNode;
}

function colorValue(t: Translate, design: Design): string {
  const { foreground } = design;
  return foreground.type === "solid"
    ? foreground.color.toUpperCase()
    : t(messages.keys.gradientPaint);
}

/** The code's colour over its background, cut on the diagonal. */
function ColorSwatch({ design }: { readonly design: Design }) {
  const colors = paintColors(design.foreground);
  const first = colors[0] ?? "#000000";
  const last = colors.at(-1) ?? first;
  const back = design.background.type === "solid" ? design.background.color : "#ffffff";
  const style: CSSProperties = {
    background: `linear-gradient(135deg, ${first}, ${last} 60%, ${back} 60%)`,
  };
  return <span className="create-pill__swatch" style={style} />;
}

function faceOf(
  t: Translate,
  part: StylePart,
  design: Design,
  base: Design,
  logoUri: string | undefined,
): PillFace {
  switch (part) {
    case "look":
      return { visual: <DesignThumb design={base} /> };
    case "color":
      return { value: colorValue(t, design), visual: <ColorSwatch design={design} /> };
    case "eyes":
      return {
        value: t(SHAPE_LABELS[design.eyes.frame]),
        visual: <ShapeGlyph d={EYE_FRAME_GLYPHS[design.eyes.frame]} />,
      };
    case "logo":
      return logoUri
        ? { value: t(messages.keys.logoPreviewAlt), visual: <img src={logoUri} alt="" /> }
        : {};
    case "frame":
      if (design.frame.style === "none") return {};
      return {
        value: design.frame.text ? `«${design.frame.text}»` : t(FRAME_LABELS[design.frame.style]),
        visual: <span className={`create-pill__frame create-pill__frame--${design.frame.style}`} />,
      };
    case "advanced":
      return {};
  }
}

interface StylePillsProps {
  readonly baseName: string;
  readonly base: Design;
  readonly changed: ReadonlySet<StylePart>;
  readonly open: StylePart | undefined;
  readonly panelId: string;
  readonly onToggle: (part: StylePart) => void;
}

/** One pill per layer of the design, each saying what it holds now and opening its panel. */
export function StylePills({ baseName, base, changed, open, panelId, onToggle }: StylePillsProps) {
  const t = useT();
  const { design, logo } = useEditor();
  const thumbBase = useMemo(() => ({ ...base, logo: null }), [base]);
  return (
    <div className="create-pills">
      {STYLE_PARTS.map((part) => {
        const face = faceOf(t, part, design, thumbBase, logo?.uri);
        const value = part === "look" ? baseName : face.value;
        const partName = t(PART_LABELS[part]);
        const quiet = part === "advanced";
        const add = !quiet && value === undefined;
        const name = add
          ? t(messages.keys.partAdd, { part: partName })
          : value === undefined
            ? partName
            : t(changed.has(part) ? messages.keys.partChanged : messages.keys.partValue, {
                part: partName,
                value,
              });
        return (
          <button
            key={part}
            type="button"
            className={cx("create-pill", (add || quiet) && "create-pill--quiet")}
            aria-label={name}
            aria-expanded={open === part}
            aria-controls={open === part ? panelId : undefined}
            onClick={() => onToggle(part)}
          >
            {add ? (
              <Icon name="plus" size={18} className="create-pill__icon" />
            ) : quiet ? (
              <Icon name="sliders" size={18} className="create-pill__icon" />
            ) : (
              <span className="create-pill__visual" aria-hidden="true">
                {face.visual}
              </span>
            )}
            <span className="create-pill__text" aria-hidden="true">
              {value === undefined || add ? (
                partName
              ) : (
                <>
                  <small>{partName}</small>
                  <span className="create-pill__value">{value}</span>
                </>
              )}
            </span>
            {changed.has(part) && <span className="create-pill__changed" aria-hidden="true" />}
          </button>
        );
      })}
    </div>
  );
}
