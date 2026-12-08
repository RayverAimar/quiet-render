export type Side = "top" | "bottom";

export interface Box {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
}

export interface Placement {
  readonly side: Side;
  /** Horizontal offset from the aligned position that keeps the box on screen. */
  readonly shift: number;
}

/** Which edge of the anchor the box lines up with: menus hang from the end, lists from the start. */
export type Align = "start" | "end";

const MARGIN = 8;
const GAP = 4;

/**
 * Where a box of `width` × `height` anchored to an edge of `anchor` fits inside `bounds`:
 * the preferred side when it has room, the other one when only that does.
 */
export function place(
  anchor: Box,
  width: number,
  height: number,
  preferred: Side,
  bounds: Box,
  align: Align = "end",
): Placement {
  const room: Record<Side, number> = {
    bottom: bounds.bottom - anchor.bottom - GAP - MARGIN,
    top: anchor.top - bounds.top - GAP - MARGIN,
  };
  const other: Side = preferred === "bottom" ? "top" : "bottom";
  const side =
    room[preferred] >= height || (room[other] < height && room[preferred] >= room[other])
      ? preferred
      : other;
  const left = align === "end" ? anchor.right - width : anchor.left;
  const min = bounds.left + MARGIN - left;
  const max = bounds.right - MARGIN - width - left;
  const shift = Math.max(min, Math.min(0, max));
  return { side, shift };
}

/** The viewport minus the bars fixed to its edges, which a popover must not slide under. */
export function visibleBounds(): Box {
  let top = 0;
  let bottom = innerHeight;
  for (const bar of document.querySelectorAll<HTMLElement>("[data-viewport-edge]")) {
    const { position } = getComputedStyle(bar);
    if (position !== "fixed" && position !== "sticky") continue;
    const rect = bar.getBoundingClientRect();
    if (rect.height === 0) continue;
    if (bar.getAttribute("data-viewport-edge") === "top") top = Math.max(top, rect.bottom);
    else bottom = Math.min(bottom, rect.top);
  }
  return { top, right: document.documentElement.clientWidth, bottom, left: 0 };
}
