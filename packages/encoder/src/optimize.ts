import {
  alphanumericValue,
  countBits,
  type DataMode,
  type InputSegment,
  isNumericCode,
} from "./segments";

interface Unit {
  readonly code: number;
  readonly bytes: Uint8Array;
}

const utf8 = new TextEncoder();

export function textUnits(text: string): Unit[] {
  const units: Unit[] = [];
  for (const char of text) {
    units.push({ code: char.codePointAt(0) ?? 0, bytes: utf8.encode(char) });
  }
  return units;
}

export function byteUnits(bytes: Uint8Array): Unit[] {
  return Array.from(bytes, (b) => ({ code: b, bytes: new Uint8Array([b]) }));
}

// States carry the count residue of the open segment because the last numeric group of 1 or 2
// digits and a trailing odd alphanumeric character are cheaper per character than full groups.
const STATES: readonly { mode: DataMode; residue: number }[] = [
  { mode: "numeric", residue: 0 },
  { mode: "numeric", residue: 1 },
  { mode: "numeric", residue: 2 },
  { mode: "alphanumeric", residue: 0 },
  { mode: "alphanumeric", residue: 1 },
  { mode: "byte", residue: 0 },
];
const STATE_COUNT = STATES.length;

function stateIndex(mode: DataMode, residue: number): number {
  return mode === "numeric" ? residue : mode === "alphanumeric" ? 3 + residue : 5;
}

function characterCost(mode: DataMode, residue: number, unit: Unit): number {
  if (mode === "numeric") return residue === 0 ? 4 : 3;
  if (mode === "alphanumeric") return residue === 0 ? 6 : 5;
  return 8 * unit.bytes.length;
}

function fits(mode: DataMode, unit: Unit): boolean {
  if (mode === "numeric") return isNumericCode(unit.code);
  if (mode === "alphanumeric") return alphanumericValue(unit.code) >= 0;
  return true;
}

/**
 * Shortest-bitstream segmentation for a version range, by dynamic programming over characters.
 * Exact except that a run longer than its character count field allows is split afterwards.
 */
export function optimalSegments(units: readonly Unit[], version: number): InputSegment[] {
  const n = units.length;
  if (n === 0) return [];
  const cost = new Float64Array((n + 1) * STATE_COUNT).fill(Number.POSITIVE_INFINITY);
  const from = new Int8Array((n + 1) * STATE_COUNT);
  const opens = new Uint8Array((n + 1) * STATE_COUNT);
  const header: Record<DataMode, number> = {
    numeric: 4 + countBits("numeric", version),
    alphanumeric: 4 + countBits("alphanumeric", version),
    byte: 4 + countBits("byte", version),
  };

  for (let i = 0; i < n; i++) {
    const unit = units[i] as Unit;
    let cheapest = 0;
    let cheapestState = -1;
    if (i > 0) {
      cheapest = Number.POSITIVE_INFINITY;
      for (let s = 0; s < STATE_COUNT; s++) {
        const c = cost[i * STATE_COUNT + s] ?? Number.POSITIVE_INFINITY;
        if (c < cheapest) {
          cheapest = c;
          cheapestState = s;
        }
      }
    }
    for (const mode of ["numeric", "alphanumeric", "byte"] as const) {
      if (!fits(mode, unit)) continue;
      const relax = (target: number, value: number, prev: number, open: boolean): void => {
        const at = (i + 1) * STATE_COUNT + target;
        if (value < (cost[at] ?? Number.POSITIVE_INFINITY)) {
          cost[at] = value;
          from[at] = prev;
          opens[at] = open ? 1 : 0;
        }
      };
      relax(
        stateIndex(mode, 1 % residueModulus(mode)),
        cheapest + header[mode] + characterCost(mode, 0, unit),
        cheapestState,
        true,
      );
      if (i === 0) continue;
      for (let residue = 0; residue < residueModulus(mode); residue++) {
        const prev = stateIndex(mode, residue);
        const base = cost[i * STATE_COUNT + prev] ?? Number.POSITIVE_INFINITY;
        if (base === Number.POSITIVE_INFINITY) continue;
        relax(
          stateIndex(mode, (residue + 1) % residueModulus(mode)),
          base + characterCost(mode, residue, unit),
          prev,
          false,
        );
      }
    }
  }

  let state = 0;
  for (let s = 1; s < STATE_COUNT; s++) {
    if ((cost[n * STATE_COUNT + s] ?? 0) < (cost[n * STATE_COUNT + state] ?? 0)) state = s;
  }
  const modes: DataMode[] = new Array(n);
  const starts = new Uint8Array(n);
  for (let i = n; i > 0; i--) {
    const at = i * STATE_COUNT + state;
    modes[i - 1] = (STATES[state] as { mode: DataMode }).mode;
    starts[i - 1] = opens[at] ?? 0;
    state = from[at] ?? 0;
  }

  const segments: InputSegment[] = [];
  let begin = 0;
  for (let i = 1; i <= n; i++) {
    if (i === n || starts[i] === 1) {
      segments.push(...buildSegments(modes[begin] as DataMode, units.slice(begin, i), version));
      begin = i;
    }
  }
  return segments;
}

function residueModulus(mode: DataMode): number {
  return mode === "numeric" ? 3 : mode === "alphanumeric" ? 2 : 1;
}

function buildSegments(mode: DataMode, units: readonly Unit[], version: number): InputSegment[] {
  const limit = (1 << countBits(mode, version)) - 1;
  const segments: InputSegment[] = [];
  if (mode === "byte") {
    const bytes = concatBytes(units);
    for (let i = 0; i < bytes.length; i += limit) {
      segments.push({ mode, bytes: bytes.subarray(i, i + limit) });
    }
    return segments;
  }
  const text = String.fromCharCode(...units.map((u) => u.code));
  for (let i = 0; i < text.length; i += limit) {
    segments.push({ mode, text: text.slice(i, i + limit) });
  }
  return segments;
}

function concatBytes(units: readonly Unit[]): Uint8Array {
  const out = new Uint8Array(units.reduce((sum, u) => sum + u.bytes.length, 0));
  let offset = 0;
  for (const unit of units) {
    out.set(unit.bytes, offset);
    offset += unit.bytes.length;
  }
  return out;
}
