import { type PathCommand, parsePath } from "../geometry/path-parse";

export interface Transform {
  readonly scale: number;
  readonly tx: number;
  readonly ty: number;
}

/** Flat closed polygons as `[x0, y0, x1, y1, ...]` in pixels. */
export type Polygon = number[];

const TOLERANCE = 0.02;
const MAX_STEPS = 256;

/** Flattens path data into polygons, with curves and arcs within `TOLERANCE` px. */
export function flattenPath(d: string, { scale, tx, ty }: Transform): Polygon[] {
  const polygons: Polygon[] = [];
  let current: Polygon = [];
  let x = 0;
  let y = 0;
  let startX = 0;
  let startY = 0;
  const finish = () => {
    if (current.length >= 6) polygons.push(current);
    current = [];
  };
  const push = (px: number, py: number) => {
    current.push(px * scale + tx, py * scale + ty);
  };

  for (const command of parsePath(d)) {
    switch (command.type) {
      case "M":
        finish();
        push(command.x, command.y);
        startX = command.x;
        startY = command.y;
        break;
      case "L":
        push(command.x, command.y);
        break;
      case "Q": {
        const deviation =
          Math.hypot(x - 2 * command.x1 + command.x, y - 2 * command.y1 + command.y) * scale;
        const steps = stepsFor(Math.sqrt(deviation / (4 * TOLERANCE)));
        for (let i = 1; i <= steps; i++) {
          const t = i / steps;
          const u = 1 - t;
          push(
            u * u * x + 2 * u * t * command.x1 + t * t * command.x,
            u * u * y + 2 * u * t * command.y1 + t * t * command.y,
          );
        }
        break;
      }
      case "A":
        arc(x, y, command, scale, push);
        break;
      case "Z":
        finish();
        x = startX;
        y = startY;
        continue;
    }
    x = command.x;
    y = command.y;
  }
  finish();
  return polygons;
}

function stepsFor(n: number): number {
  return Math.min(MAX_STEPS, Math.max(1, Math.ceil(n)));
}

type ArcCommand = Extract<PathCommand, { type: "A" }>;

/** Endpoint to centre parameterization, SVG 1.1 appendix F.6.5. */
function arc(
  x1: number,
  y1: number,
  a: ArcCommand,
  scale: number,
  push: (x: number, y: number) => void,
): void {
  let rx = Math.abs(a.rx);
  let ry = Math.abs(a.ry);
  if (rx === 0 || ry === 0 || (x1 === a.x && y1 === a.y)) {
    push(a.x, a.y);
    return;
  }
  const phi = (a.rotation * Math.PI) / 180;
  const cos = Math.cos(phi);
  const sin = Math.sin(phi);
  const hx = (x1 - a.x) / 2;
  const hy = (y1 - a.y) / 2;
  const px = cos * hx + sin * hy;
  const py = -sin * hx + cos * hy;
  const lambda = (px * px) / (rx * rx) + (py * py) / (ry * ry);
  if (lambda > 1) {
    rx *= Math.sqrt(lambda);
    ry *= Math.sqrt(lambda);
  }
  const num = rx * rx * ry * ry - rx * rx * py * py - ry * ry * px * px;
  const den = rx * rx * py * py + ry * ry * px * px;
  const sign = a.largeArc === a.sweep ? -1 : 1;
  const k = sign * Math.sqrt(Math.max(0, num / den));
  const cpx = (k * rx * py) / ry;
  const cpy = (-k * ry * px) / rx;
  const cx = cos * cpx - sin * cpy + (x1 + a.x) / 2;
  const cy = sin * cpx + cos * cpy + (y1 + a.y) / 2;
  const start = Math.atan2((py - cpy) / ry, (px - cpx) / rx);
  let delta = Math.atan2((-py - cpy) / ry, (-px - cpx) / rx) - start;
  if (a.sweep && delta < 0) delta += 2 * Math.PI;
  if (!a.sweep && delta > 0) delta -= 2 * Math.PI;

  const radius = Math.max(rx, ry) * scale;
  const maxStep = radius > TOLERANCE ? 2 * Math.acos(1 - TOLERANCE / radius) : Math.PI;
  const steps = stepsFor(Math.abs(delta) / maxStep);
  for (let i = 1; i < steps; i++) {
    const angle = start + (delta * i) / steps;
    const ex = rx * Math.cos(angle);
    const ey = ry * Math.sin(angle);
    push(cx + cos * ex - sin * ey, cy + sin * ex + cos * ey);
  }
  push(a.x, a.y);
}
