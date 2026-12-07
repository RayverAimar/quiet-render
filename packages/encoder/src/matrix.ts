import { formatBits, versionBits } from "./bch";
import { maskApplies } from "./masks";
import { alignmentPositions, symbolSize } from "./tables";
import { type ErrorCorrectionLevel, type MaskPattern, ModuleKind } from "./types";

export interface Template {
  readonly size: number;
  readonly kinds: Uint8Array;
  /** Function pattern colours; format modules stay light until a mask is chosen. */
  readonly modules: Uint8Array;
  /** Data region module indices in codeword bit order (Figure 13 zigzag). */
  readonly placement: Int32Array;
  readonly formatCopies: readonly [Int32Array, Int32Array];
}

const templates = new Map<number, Template>();

export function template(version: number): Template {
  const cached = templates.get(version);
  if (cached) return cached;
  const built = buildTemplate(version);
  templates.set(version, built);
  return built;
}

function buildTemplate(version: number): Template {
  const size = symbolSize(version);
  const kinds = new Uint8Array(size * size);
  const modules = new Uint8Array(size * size);
  const set = (x: number, y: number, kind: ModuleKind, dark: boolean): void => {
    kinds[y * size + x] = kind;
    modules[y * size + x] = dark ? 1 : 0;
  };

  for (let i = 0; i < size; i++) {
    set(6, i, ModuleKind.Timing, i % 2 === 0);
    set(i, 6, ModuleKind.Timing, i % 2 === 0);
  }

  for (const [cx, cy] of [
    [3, 3],
    [size - 4, 3],
    [3, size - 4],
  ] as const) {
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const x = cx + dx;
        const y = cy + dy;
        if (x < 0 || y < 0 || x >= size || y >= size) continue;
        const ring = Math.max(Math.abs(dx), Math.abs(dy));
        if (ring === 4) set(x, y, ModuleKind.Separator, false);
        else set(x, y, ModuleKind.Finder, ring !== 2);
      }
    }
  }

  const align = alignmentPositions(version);
  const last = align.length - 1;
  align.forEach((cy, row) => {
    align.forEach((cx, col) => {
      const onFinder =
        (row === 0 && col === 0) || (row === 0 && col === last) || (row === last && col === 0);
      if (onFinder) return;
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          set(cx + dx, cy + dy, ModuleKind.Alignment, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
        }
      }
    });
  });

  const formatCopies = formatPositions(size);
  for (const copy of formatCopies) {
    for (const index of copy) kinds[index] = ModuleKind.Format;
  }
  set(8, size - 8, ModuleKind.DarkModule, true);

  if (version >= 7) {
    const bits = versionBits(version);
    for (let i = 0; i < 18; i++) {
      const dark = ((bits >>> i) & 1) === 1;
      const a = size - 11 + (i % 3);
      const b = Math.floor(i / 3);
      set(a, b, ModuleKind.Version, dark);
      set(b, a, ModuleKind.Version, dark);
    }
  }

  return { size, kinds, modules, placement: zigzag(size, kinds), formatCopies };
}

/** Row-major indices of format bit i (LSB first) in each of the two copies. */
function formatPositions(size: number): [Int32Array, Int32Array] {
  const at = (x: number, y: number): number => y * size + x;
  const nearTopLeft = new Int32Array(15);
  const split = new Int32Array(15);
  for (let i = 0; i < 15; i++) {
    nearTopLeft[i] = i < 6 ? at(8, i) : i < 8 ? at(8, i + 1) : i === 8 ? at(7, 8) : at(14 - i, 8);
    split[i] = i < 8 ? at(size - 1 - i, 8) : at(8, size - 15 + i);
  }
  return [nearTopLeft, split];
}

function zigzag(size: number, kinds: Uint8Array): Int32Array {
  const order: number[] = [];
  for (let right = size - 1; right >= 1; right -= 2) {
    // The vertical timing pattern takes column 6 out of the column pairs.
    if (right === 6) right = 5;
    const upward = ((right + 1) & 2) === 0;
    for (let step = 0; step < size; step++) {
      const y = upward ? size - 1 - step : step;
      for (const x of [right, right - 1]) {
        if (kinds[y * size + x] === ModuleKind.Data) order.push(y * size + x);
      }
    }
  }
  return Int32Array.from(order);
}

export function applyMask(t: Template, modules: Uint8Array, mask: MaskPattern): void {
  for (const index of t.placement) {
    if (maskApplies(mask, Math.floor(index / t.size), index % t.size)) {
      modules[index] = (modules[index] ?? 0) ^ 1;
    }
  }
}

export function drawFormat(
  t: Template,
  modules: Uint8Array,
  ecl: ErrorCorrectionLevel,
  mask: MaskPattern,
): void {
  const bits = formatBits(ecl, mask);
  for (const copy of t.formatCopies) {
    copy.forEach((index, i) => {
      modules[index] = (bits >>> i) & 1;
    });
  }
}
