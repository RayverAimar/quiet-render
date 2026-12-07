// Absorbs binary error such as 0.29 * 100 = 28.999999999999996.
const EPSILON = 1e-9;

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function floor2(value: number): number {
  return Math.floor(value * 100 + EPSILON) / 100;
}

export function ceil2(value: number): number {
  return Math.ceil(value * 100 - EPSILON) / 100;
}

export function ceilInteger(value: number): number {
  return Math.ceil(value - EPSILON);
}
