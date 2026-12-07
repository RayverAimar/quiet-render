import { assertPositive } from "../assert";
import type { Ir, IrPaint } from "../layout/ir";
import { logoFor } from "./logos";

export interface GradientLike {
  addColorStop(offset: number, color: string): void;
}

/** The part of `CanvasRenderingContext2D` / `OffscreenCanvasRenderingContext2D` this needs. */
export interface CanvasContextLike<P, I> {
  fillStyle: unknown;
  save(): void;
  restore(): void;
  scale(x: number, y: number): void;
  translate(x: number, y: number): void;
  createLinearGradient(x0: number, y0: number, x1: number, y1: number): GradientLike;
  createRadialGradient(
    x0: number,
    y0: number,
    r0: number,
    x1: number,
    y1: number,
    r1: number,
  ): GradientLike;
  fill(path: P): void;
  clip(path: P): void;
  drawImage(image: I, dx: number, dy: number, dw: number, dh: number): void;
}

export interface CanvasOptions<P, I> {
  /** Usually `(d) => new Path2D(d)`; injected so this module never touches globals. */
  readonly createPath: (d: string) => P;
  readonly pixelsPerModule: number;
  /** Logo images by asset id. */
  readonly logos?: Readonly<Record<string, I>>;
}

function fillStyle<P, I>(ctx: CanvasContextLike<P, I>, paint: IrPaint): unknown {
  if (paint.type === "solid") return paint.color;
  const gradient =
    paint.type === "linear"
      ? ctx.createLinearGradient(paint.x1, paint.y1, paint.x2, paint.y2)
      : ctx.createRadialGradient(paint.cx, paint.cy, 0, paint.cx, paint.cy, paint.r);
  for (const stop of paint.stops) gradient.addColorStop(stop.offset, stop.color);
  return gradient;
}

/** Draws the IR with its viewBox origin at the canvas origin. */
export function drawToCanvas<P, I>(
  ir: Ir,
  ctx: CanvasContextLike<P, I>,
  options: CanvasOptions<P, I>,
): void {
  assertPositive("pixelsPerModule", options.pixelsPerModule);
  ctx.save();
  ctx.scale(options.pixelsPerModule, options.pixelsPerModule);
  ctx.translate(-ir.viewBox.x, -ir.viewBox.y);
  for (const item of ir.items) {
    if (item.kind === "logo") {
      const image = logoFor(options.logos, item.assetId);
      if (image === undefined) continue;
      ctx.save();
      ctx.clip(options.createPath(item.clip));
      ctx.drawImage(image, item.box.x, item.box.y, item.box.width, item.box.height);
      ctx.restore();
      continue;
    }
    ctx.fillStyle = fillStyle(ctx, item.paint);
    ctx.fill(options.createPath(item.d));
  }
  ctx.restore();
}
