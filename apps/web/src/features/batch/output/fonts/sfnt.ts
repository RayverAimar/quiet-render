const WOFF_SIGNATURE = 0x774f4646;
const WOFF_HEADER = 44;
const WOFF_ENTRY = 20;
const SFNT_HEADER = 12;
const SFNT_ENTRY = 16;

async function inflate(bytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array> {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

const padded = (length: number): number => (length + 3) & ~3;

/** The TrueType/OpenType file inside a WOFF 1.0 file (its tables are zlib streams). */
export async function woffToSfnt(woff: Uint8Array<ArrayBuffer>): Promise<Uint8Array> {
  const view = new DataView(woff.buffer, woff.byteOffset, woff.byteLength);
  if (view.getUint32(0) !== WOFF_SIGNATURE) throw new Error("Not a WOFF 1.0 file");
  const count = view.getUint16(12);
  const tables = await Promise.all(
    Array.from({ length: count }, async (_, n) => {
      const entry = WOFF_HEADER + n * WOFF_ENTRY;
      const offset = view.getUint32(entry + 4);
      const compressed = view.getUint32(entry + 8);
      const length = view.getUint32(entry + 12);
      const raw = woff.subarray(offset, offset + compressed);
      return {
        tag: view.getUint32(entry),
        checksum: view.getUint32(entry + 16),
        data: compressed < length ? await inflate(raw) : raw,
      };
    }),
  );

  let size = SFNT_HEADER + count * SFNT_ENTRY;
  for (const table of tables) size += padded(table.data.length);
  const sfnt = new Uint8Array(size);
  const out = new DataView(sfnt.buffer);
  const selector = Math.floor(Math.log2(count));
  out.setUint32(0, view.getUint32(4));
  out.setUint16(4, count);
  out.setUint16(6, 2 ** selector * 16);
  out.setUint16(8, selector);
  out.setUint16(10, count * 16 - 2 ** selector * 16);
  let offset = SFNT_HEADER + count * SFNT_ENTRY;
  for (const [n, table] of tables.entries()) {
    const entry = SFNT_HEADER + n * SFNT_ENTRY;
    out.setUint32(entry, table.tag);
    out.setUint32(entry + 4, table.checksum);
    out.setUint32(entry + 8, offset);
    out.setUint32(entry + 12, table.data.length);
    sfnt.set(table.data, offset);
    offset += padded(table.data.length);
  }
  return sfnt;
}

function tableOffset(view: DataView, tag: string): number | undefined {
  const wanted = [...tag].reduce((value, char) => value * 256 + char.charCodeAt(0), 0);
  const count = view.getUint16(4);
  for (let n = 0; n < count; n++) {
    const entry = SFNT_HEADER + n * SFNT_ENTRY;
    if (view.getUint32(entry) === wanted) return view.getUint32(entry + 8);
  }
  return undefined;
}

function format4(view: DataView, at: number, into: Set<number>): void {
  const segments = view.getUint16(at + 6) / 2;
  const ends = at + 14;
  const starts = ends + segments * 2 + 2;
  const deltas = starts + segments * 2;
  const rangeOffsets = deltas + segments * 2;
  for (let s = 0; s < segments; s++) {
    const start = view.getUint16(starts + s * 2);
    const end = view.getUint16(ends + s * 2);
    const delta = view.getUint16(deltas + s * 2);
    const rangeAt = rangeOffsets + s * 2;
    const range = view.getUint16(rangeAt);
    for (let code = start; code <= end && code !== 0xffff; code++) {
      const index = range === 0 ? code : view.getUint16(rangeAt + range + (code - start) * 2);
      if (range !== 0 && index === 0) continue;
      if (((index + delta) & 0xffff) !== 0) into.add(code);
    }
  }
}

function format12(view: DataView, at: number, into: Set<number>): void {
  const groups = view.getUint32(at + 12);
  for (let g = 0; g < groups; g++) {
    const group = at + 16 + g * 12;
    const start = view.getUint32(group);
    const end = view.getUint32(group + 4);
    const first = view.getUint32(group + 8);
    for (let code = start; code <= end; code++) if (first + code - start !== 0) into.add(code);
  }
}

/** Every code point the font's Unicode cmap maps to a real glyph. */
export function coverage(sfnt: Uint8Array): ReadonlySet<number> {
  const view = new DataView(sfnt.buffer, sfnt.byteOffset, sfnt.byteLength);
  const cmap = tableOffset(view, "cmap");
  const covered = new Set<number>();
  if (cmap === undefined) return covered;
  const records = view.getUint16(cmap + 2);
  for (let r = 0; r < records; r++) {
    const record = cmap + 4 + r * 8;
    const platform = view.getUint16(record);
    const encoding = view.getUint16(record + 2);
    if (platform !== 0 && !(platform === 3 && (encoding === 1 || encoding === 10))) continue;
    const at = cmap + view.getUint32(record + 4);
    const format = view.getUint16(at);
    if (format === 4) format4(view, at, covered);
    else if (format === 12) format12(view, at, covered);
  }
  return covered;
}
