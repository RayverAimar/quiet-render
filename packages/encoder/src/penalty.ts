const N1 = 3;
const N2 = 3;
const N3 = 40;
const N4 = 10;

export function penalty(modules: Uint8Array, size: number): number {
  const line = new Uint8Array(size);
  const runs = new Int32Array(size + 2);
  let n1 = 0;
  let n3 = 0;
  for (let i = 0; i < size; i++) {
    for (const horizontal of [true, false]) {
      for (let j = 0; j < size; j++) {
        line[j] = modules[horizontal ? i * size + j : j * size + i] ?? 0;
      }
      const scored = scoreLine(line, runs);
      n1 += scored.n1;
      n3 += scored.n3;
    }
  }

  let n2 = 0;
  let dark = 0;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const c = modules[y * size + x] ?? 0;
      dark += c;
      if (
        x + 1 < size &&
        y + 1 < size &&
        c === modules[y * size + x + 1] &&
        c === modules[(y + 1) * size + x] &&
        c === modules[(y + 1) * size + x + 1]
      ) {
        n2 += N2;
      }
    }
  }

  // k counts whole 5% steps away from 50% dark; a deviation of exactly 5k% still rates k-1.
  const total = size * size;
  const k = Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1;
  return n1 + n2 + n3 + Math.max(0, k) * N4;
}

function scoreLine(line: Uint8Array, runs: Int32Array): { n1: number; n3: number } {
  const size = line.length;
  let n1 = 0;
  let count = 0;
  // Run 0 is always light: the quiet zone outside the symbol counts as light modules.
  if (line[0] === 1) runs[count++] = 0;
  let length = 1;
  for (let i = 1; i <= size; i++) {
    if (i < size && line[i] === line[i - 1]) {
      length++;
      continue;
    }
    if (length >= 5) n1 += N1 + (length - 5);
    runs[count++] = length;
    length = 1;
  }
  if (line[size - 1] === 1) runs[count++] = 0;
  runs[0] = (runs[0] ?? 0) + size;
  runs[count - 1] = (runs[count - 1] ?? 0) + size;

  // 1:1:3:1:1 dark-light-dark-light-dark with a light run of 4 units on either side, each side
  // counted on its own, as zxing and Nayuki also read the rule.
  let n3 = 0;
  for (let i = 1; i + 5 < count; i += 2) {
    const unit = runs[i] ?? 0;
    if (
      runs[i + 1] !== unit ||
      runs[i + 2] !== 3 * unit ||
      runs[i + 3] !== unit ||
      runs[i + 4] !== unit
    ) {
      continue;
    }
    const before = runs[i - 1] ?? 0;
    const after = runs[i + 5] ?? 0;
    if (before >= 4 * unit && after >= unit) n3 += N3;
    if (after >= 4 * unit && before >= unit) n3 += N3;
  }
  return { n1, n3 };
}
