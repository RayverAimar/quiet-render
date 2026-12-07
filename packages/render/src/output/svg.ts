import { assertPositive } from "../assert";
import { formatNumber as n } from "../geometry/path-builder";
import type { Ir, IrLogo, IrPaint } from "../layout/ir";
import { logoFor } from "./logos";

export interface SvgOptions {
  /** Prefix for gradient and clip ids, so several codes can share a document. */
  readonly idPrefix: string;
  /** Width in px; height follows the viewBox. Omit for a unitless, scalable SVG. */
  readonly size?: number;
  /** Logo images by asset id, as base64 `data:image/...` URIs. A missing logo leaves its area empty. */
  readonly logos?: Readonly<Record<string, string>>;
}

const ID_PREFIX = /^[A-Za-z][\w-]*$/;
// The IR is a plain structural type, so markup must not trust it came from a parsed design.
const COLOR = /^#[0-9a-f]{6}$/i;
const PATH_DATA = /^[MmLlHhVvQqAaZz0-9.eE+\-\s,]*$/;
const DATA_URI = /^data:image\/(?:png|jpeg|webp|gif|svg\+xml);base64,[A-Za-z0-9+/]+={0,2}$/;

function color(value: string): string {
  if (!COLOR.test(value)) throw new TypeError("Colours must be #rrggbb");
  return value;
}

function pathData(value: string): string {
  if (!PATH_DATA.test(value)) throw new TypeError("Path data has unexpected characters");
  return value;
}

function gradientDef(paint: Exclude<IrPaint, { type: "solid" }>, id: string): string {
  const stops = paint.stops
    .map((stop) => `<stop offset="${n(stop.offset)}" stop-color="${color(stop.color)}"/>`)
    .join("");
  return paint.type === "linear"
    ? `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${n(paint.x1)}" y1="${n(paint.y1)}" x2="${n(paint.x2)}" y2="${n(paint.y2)}">${stops}</linearGradient>`
    : `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${n(paint.cx)}" cy="${n(paint.cy)}" r="${n(paint.r)}">${stops}</radialGradient>`;
}

function logoElement(item: IrLogo, href: string, clipId: string, defs: string[]): string {
  // Logos are embedded as images only: user SVG markup never becomes part of this document.
  if (!DATA_URI.test(href)) throw new TypeError("Logo must be a base64 data:image URI");
  defs.push(`<clipPath id="${clipId}"><path d="${pathData(item.clip)}"/></clipPath>`);
  const { x, y, width, height } = item.box;
  return `<image href="${href}" x="${n(x)}" y="${n(y)}" width="${n(width)}" height="${n(height)}" preserveAspectRatio="none" clip-path="url(#${clipId})"/>`;
}

/** Deterministic SVG markup: the same IR and options always give the same string. */
export function toSvg(ir: Ir, options: SvgOptions): string {
  if (!ID_PREFIX.test(options.idPrefix)) {
    throw new TypeError("idPrefix must start with a letter and use only letters, digits, - and _");
  }
  if (options.size !== undefined) assertPositive("size", options.size);
  const defs: string[] = [];
  const body: string[] = [];
  const gradients = new Map<string, string>();
  const fillOf = (paint: IrPaint): string => {
    if (paint.type === "solid") return color(paint.color);
    const key = JSON.stringify(paint);
    let id = gradients.get(key);
    if (!id) {
      id = `${options.idPrefix}-paint${gradients.size}`;
      gradients.set(key, id);
      defs.push(gradientDef(paint, id));
    }
    return `url(#${id})`;
  };
  let clips = 0;
  for (const item of ir.items) {
    if (item.kind === "logo") {
      const href = logoFor(options.logos, item.assetId);
      if (href) body.push(logoElement(item, href, `${options.idPrefix}-clip${clips++}`, defs));
      continue;
    }
    body.push(`<path d="${pathData(item.d)}" fill="${fillOf(item.paint)}"/>`);
  }
  const { x, y, width, height } = ir.viewBox;
  const size =
    options.size === undefined
      ? ""
      : ` width="${n(options.size)}" height="${n((options.size * height) / width)}"`;
  const head = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${n(x)} ${n(y)} ${n(width)} ${n(height)}"${size}>`;
  const defsBlock = defs.length > 0 ? [`<defs>${defs.join("")}</defs>`] : [];
  return [head, ...defsBlock, ...body, "</svg>"].join("\n");
}
