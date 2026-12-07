const PRECISION = 1000;

const quantize = (n: number): number => Math.round(n * PRECISION);

function formatUnits(units: number): string {
  return units === 0 ? "0" : String(units / PRECISION);
}

/** Formats a coordinate the way path data does: at most three decimals, no "-0". */
export function formatNumber(n: number): string {
  return formatUnits(quantize(n));
}

function joinNumbers(units: readonly number[]): string {
  let out = "";
  for (const [i, n] of units.entries()) {
    const text = formatUnits(n);
    out += i > 0 && !text.startsWith("-") ? ` ${text}` : text;
  }
  return out;
}

/**
 * Writes compact, deterministic SVG path data. Coordinates are snapped to 1/1000 and relative
 * commands are computed from the snapped points, so rounding never drifts along a path.
 */
export class PathBuilder {
  private out = "";
  private x = 0;
  private y = 0;
  private startX = 0;
  private startY = 0;

  moveTo(x: number, y: number): this {
    const first = this.out === "";
    const [dx, dy] = this.advance(x, y);
    this.startX = this.x;
    this.startY = this.y;
    this.out += first ? `M${joinNumbers([this.x, this.y])}` : `m${joinNumbers([dx, dy])}`;
    return this;
  }

  lineTo(x: number, y: number): this {
    const [dx, dy] = this.advance(x, y);
    return this.lineToUnits(dx, dy);
  }

  quadTo(x1: number, y1: number, x: number, y: number): this {
    const cx = quantize(x1) - this.x;
    const cy = quantize(y1) - this.y;
    const [dx, dy] = this.advance(x, y);
    this.out += `q${joinNumbers([cx, cy, dx, dy])}`;
    return this;
  }

  arcTo(radius: number, sweep: boolean, x: number, y: number): this {
    const r = quantize(radius);
    const [dx, dy] = this.advance(x, y);
    if (dx === 0 && dy === 0) return this;
    if (r === 0) return this.lineToUnits(dx, dy);
    const flags = `0 0 ${sweep ? 1 : 0}`;
    this.out += `a${joinNumbers([r, r])} ${flags} ${joinNumbers([dx, dy])}`;
    return this;
  }

  close(): this {
    this.out += "z";
    this.x = this.startX;
    this.y = this.startY;
    return this;
  }

  toString(): string {
    return this.out;
  }

  private advance(x: number, y: number): [number, number] {
    const nx = quantize(x);
    const ny = quantize(y);
    const delta: [number, number] = [nx - this.x, ny - this.y];
    this.x = nx;
    this.y = ny;
    return delta;
  }

  private lineToUnits(dx: number, dy: number): this {
    if (dx === 0 && dy === 0) return this;
    if (dy === 0) this.out += `h${formatUnits(dx)}`;
    else if (dx === 0) this.out += `v${formatUnits(dy)}`;
    else this.out += `l${joinNumbers([dx, dy])}`;
    return this;
  }
}
