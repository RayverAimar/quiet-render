import type { GradientStop } from "../design/schema";

export interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** Gradient coordinates are absolute, in viewBox units. */
export type IrPaint =
  | { readonly type: "solid"; readonly color: string }
  | {
      readonly type: "linear";
      readonly x1: number;
      readonly y1: number;
      readonly x2: number;
      readonly y2: number;
      readonly stops: readonly GradientStop[];
    }
  | {
      readonly type: "radial";
      readonly cx: number;
      readonly cy: number;
      readonly r: number;
      readonly stops: readonly GradientStop[];
    };

export type FillKind =
  | "background"
  | "modules"
  | "eye-frames"
  | "eye-pupils"
  | "frame"
  | "frame-text";

/** A path filled with the nonzero rule. Path data uses only M, h, v, l, q, a and z. */
export interface IrFill {
  readonly kind: FillKind;
  readonly d: string;
  readonly paint: IrPaint;
}

export interface IrLogo {
  readonly kind: "logo";
  readonly assetId: string;
  /** Where the image is drawn, already fitted to its aspect ratio. */
  readonly box: Box;
  /** Clip outline of the logo shape. */
  readonly clip: string;
}

export type IrItem = IrFill | IrLogo;

/**
 * Layout result in module units: the symbol's top-left module is at (0, 0) and the quiet zone
 * and frame extend into negative coordinates.
 */
export interface Ir {
  readonly viewBox: Box;
  /** Symbol size in modules, without the quiet zone. */
  readonly size: number;
  readonly items: readonly IrItem[];
}
