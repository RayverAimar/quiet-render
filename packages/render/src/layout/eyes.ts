import type { EyeFrameShape, EyePupilShape } from "../design/schema";
import {
  type Contour,
  type CornerStyle,
  type Corners,
  contourPath,
  cornerRect,
  mapCorners,
  ring,
  uniform,
} from "../geometry/contour";

type Placement = "top-left" | "top-right" | "bottom-left";

interface Eye {
  readonly x: number;
  readonly y: number;
  readonly placement: Placement;
}

// Rounder leaf corners throw off zxing's finder fit, most from version 7 on and with small modules.
const LEAF_RADIUS = 2;
const CUT = 1.5;
const ROUNDED_FRAME = 2;
const ROUNDED_PUPIL = 0.8;
/**
 * Scanners also check the 1:1:3:1:1 ratio along both diagonals of a finder. A pupil may reach
 * this far past the ideal diagonal extent for its frame before its corner gives way, and fall this
 * far short of it before a diamond's sides bow out.
 */
const DIAGONAL_OVERSHOOT = 0.35;
const DIAGONAL_SHORTFALL = 0.5;

const round = (size: number): CornerStyle => ({ cut: false, size });
const cut = (size: number): CornerStyle => ({ cut: true, size });

function eyePositions(size: number): readonly Eye[] {
  return [
    { x: 0, y: 0, placement: "top-left" },
    { x: size - 7, y: 0, placement: "top-right" },
    { x: 0, y: size - 7, placement: "bottom-left" },
  ];
}

/** Leaf corners: the eye's outer corner and the one facing the centre of the symbol. */
function leaf<T>(placement: Placement, big: T, small: T): Corners<T> {
  return placement === "top-left" ? [big, small, big, small] : [small, big, small, big];
}

interface FrameCorners {
  readonly outer: Corners<CornerStyle>;
  readonly inner: Corners<CornerStyle>;
}

function frameCorners(shape: EyeFrameShape, placement: Placement): FrameCorners {
  switch (shape) {
    case "rounded":
      return { outer: uniform(round(ROUNDED_FRAME)), inner: uniform(round(ROUNDED_FRAME - 1)) };
    case "circle":
      return { outer: uniform(round(3.5)), inner: uniform(round(2.5)) };
    case "leaf":
      return {
        outer: leaf(placement, round(LEAF_RADIUS), round(0)),
        inner: leaf(placement, round(LEAF_RADIUS - 1), round(0)),
      };
    case "cut":
      // This inner cut keeps the diagonal stroke as wide as the straight ones.
      return { outer: uniform(cut(CUT)), inner: uniform(cut(CUT + 1 - Math.SQRT2)) };
    default:
      return { outer: uniform(round(0)), inner: uniform(round(0)) };
  }
}

/** Distance from the centre of a square of half side `half` to its corner, along the diagonal. */
function diagonalExtent(corner: CornerStyle, half: number): number {
  return corner.cut
    ? (half - corner.size / 2) * Math.SQRT2
    : (half - corner.size) * Math.SQRT2 + corner.size;
}

/** Where the pupil should end along each diagonal so the gap matches the ring. */
function idealPupilExtents(frame: FrameCorners): Corners<number> {
  return mapCorners(
    frame.outer,
    (outer, i) =>
      2 * diagonalExtent(frame.inner[i] as CornerStyle, 2.5) - diagonalExtent(outer, 3.5),
  );
}

/** Trims a pupil corner, in the frame's own corner style, until it ends at `extent`. */
function giveWay(pupil: CornerStyle, frame: CornerStyle, extent: number): CornerStyle {
  if (diagonalExtent(pupil, 1.5) <= extent) return pupil;
  return frame.cut
    ? cut(2 * (1.5 - extent / Math.SQRT2))
    : round((1.5 * Math.SQRT2 - extent) / (Math.SQRT2 - 1));
}

function pupilCorners(shape: EyePupilShape, placement: Placement): Corners<CornerStyle> {
  switch (shape) {
    case "rounded":
      return uniform(round(ROUNDED_PUPIL));
    case "circle":
      return uniform(round(1.5));
    case "leaf":
      return leaf(placement, round(1.5), round(0));
    default:
      return uniform(round(0));
  }
}

/** A diamond whose sides bow out where the frame's diagonal needs a larger pupil. */
function diamondPupil(cx: number, cy: number, ideal: Corners<number>): Contour {
  const side = (extent: number) => {
    const target = Math.max(1.5 / Math.SQRT2, extent - DIAGONAL_SHORTFALL);
    // The midpoint of a quadratic side sits at 3/4 of its control point's offset plus 3/8.
    return Math.min(1.3, (target / Math.SQRT2 - 0.375) / 0.75) * 1.5;
  };
  const [tl, tr, br, bl] = mapCorners(ideal, side);
  const top = { x: cx, y: cy - 1.5 };
  return {
    start: top,
    segments: [
      { kind: "quad", control: { x: cx + tr, y: cy - tr }, to: { x: cx + 1.5, y: cy } },
      { kind: "quad", control: { x: cx + br, y: cy + br }, to: { x: cx, y: cy + 1.5 } },
      { kind: "quad", control: { x: cx - bl, y: cy + bl }, to: { x: cx - 1.5, y: cy } },
      { kind: "quad", control: { x: cx - tl, y: cy - tl }, to: top },
    ],
  };
}

function eyePupil(frameShape: EyeFrameShape, shape: EyePupilShape, eye: Eye): Contour {
  const frame = frameCorners(frameShape, eye.placement);
  const ideal = idealPupilExtents(frame);
  if (shape === "diamond") return diamondPupil(eye.x + 3.5, eye.y + 3.5, ideal);
  const corners = mapCorners(pupilCorners(shape, eye.placement), (corner, i) =>
    giveWay(corner, frame.outer[i] as CornerStyle, (ideal[i] as number) + DIAGONAL_OVERSHOOT),
  );
  return cornerRect(eye.x + 2, eye.y + 2, 3, 3, corners);
}

export function eyeFramesPath(size: number, shape: EyeFrameShape): string {
  return contourPath(
    eyePositions(size).flatMap((eye) => {
      const { outer, inner } = frameCorners(shape, eye.placement);
      return ring(
        cornerRect(eye.x, eye.y, 7, 7, outer),
        cornerRect(eye.x + 1, eye.y + 1, 5, 5, inner),
      );
    }),
  );
}

export function eyePupilsPath(size: number, frame: EyeFrameShape, pupil: EyePupilShape): string {
  return contourPath(eyePositions(size).map((eye) => eyePupil(frame, pupil, eye)));
}
