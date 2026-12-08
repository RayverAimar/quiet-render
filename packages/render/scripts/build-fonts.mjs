// Extracts glyph outlines, advances and kerning for the frame-text charset into src/generated.
// Run: node scripts/build-fonts.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { inflateSync } from "node:zlib";
import opentype from "opentype.js";

const require = createRequire(import.meta.url);

const FONTS = [
  {
    id: "bricolage-grotesque",
    file: "@fontsource/bricolage-grotesque/files/bricolage-grotesque-latin-600-normal.woff",
  },
  { id: "newsreader", file: "@fontsource/newsreader/files/newsreader-latin-500-normal.woff" },
  { id: "dm-mono", file: "@fontsource/dm-mono/files/dm-mono-latin-500-normal.woff" },
  { id: "nunito", file: "@fontsource/nunito/files/nunito-latin-700-normal.woff" },
  {
    id: "libre-baskerville",
    file: "@fontsource/libre-baskerville/files/libre-baskerville-latin-600-normal.woff",
  },
  { id: "oswald", file: "@fontsource/oswald/files/oswald-latin-500-normal.woff" },
  { id: "caveat", file: "@fontsource/caveat/files/caveat-latin-600-normal.woff" },
  { id: "jost", file: "@fontsource/jost/files/jost-latin-500-normal.woff" },
];

const ascii = Array.from({ length: 0x7f - 0x20 }, (_, i) => String.fromCharCode(0x20 + i)).join("");
const CHARSET = `${ascii}¡¿«»ÁÉÍÓÚÜÑáéíóúüñÀÈÌÒÙàèìòùÂÊÎÔÛâêîôûÄËÏÖäëïöÇç·°ºª€£–—‘’“”…•×`;

function woffTables(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tables = new Map();
  const count = view.getUint16(12);
  for (let i = 0; i < count; i++) {
    const at = 44 + i * 20;
    const tag = String.fromCharCode(...bytes.subarray(at, at + 4));
    const offset = view.getUint32(at + 4);
    const compLength = view.getUint32(at + 8);
    const origLength = view.getUint32(at + 12);
    const raw = bytes.subarray(offset, offset + compLength);
    tables.set(tag, compLength < origLength ? new Uint8Array(inflateSync(raw)) : raw);
  }
  return tables;
}

function gposKerning(gpos) {
  if (!gpos) return () => 0;
  const view = new DataView(gpos.buffer, gpos.byteOffset, gpos.byteLength);
  const u16 = (at) => view.getUint16(at);
  const i16 = (at) => view.getInt16(at);
  const featureList = u16(6);
  const lookupList = u16(8);
  const lookupIndices = new Set();
  for (let i = 0; i < u16(featureList); i++) {
    const record = featureList + 2 + i * 6;
    const tag = String.fromCharCode(...gpos.subarray(record, record + 4));
    if (tag !== "kern") continue;
    const feature = featureList + u16(record + 4);
    for (let k = 0; k < u16(feature + 2); k++) lookupIndices.add(u16(feature + 4 + k * 2));
  }

  const coverageIndex = (table, glyph) => {
    if (u16(table) === 1) {
      for (let i = 0; i < u16(table + 2); i++) if (u16(table + 4 + i * 2) === glyph) return i;
      return -1;
    }
    for (let i = 0; i < u16(table + 2); i++) {
      const range = table + 4 + i * 6;
      if (glyph >= u16(range) && glyph <= u16(range + 2))
        return u16(range + 4) + glyph - u16(range);
    }
    return -1;
  };
  const classOf = (table, glyph) => {
    if (u16(table) === 1) {
      const first = u16(table + 2);
      const index = glyph - first;
      return index >= 0 && index < u16(table + 4) ? u16(table + 6 + index * 2) : 0;
    }
    for (let i = 0; i < u16(table + 2); i++) {
      const range = table + 4 + i * 6;
      if (glyph >= u16(range) && glyph <= u16(range + 2)) return u16(range + 4);
    }
    return 0;
  };
  const bits = (n) => n.toString(2).replaceAll("0", "").length;
  const xAdvance = (format, record) => (format & 4 ? i16(record + 2 * bits(format & 3)) : 0);

  const subtables = [];
  for (const index of [...lookupIndices].sort((a, b) => a - b)) {
    const lookup = lookupList + u16(lookupList + 2 + index * 2);
    const type = u16(lookup);
    const group = [];
    for (let s = 0; s < u16(lookup + 4); s++) {
      let table = lookup + u16(lookup + 6 + s * 2);
      let tableType = type;
      if (type === 9) {
        tableType = u16(table + 2);
        table += view.getUint32(table + 4);
      }
      if (tableType === 2) group.push(table);
    }
    subtables.push(group);
  }

  return (left, right) => {
    let total = 0;
    for (const group of subtables) {
      for (const table of group) {
        const covered = coverageIndex(table + u16(table + 2), left);
        if (covered < 0) continue;
        const format1 = u16(table + 4);
        const size1 = 2 * bits(format1);
        const size2 = 2 * bits(u16(table + 6));
        if (u16(table) === 1) {
          const set = table + u16(table + 10 + covered * 2);
          let found = false;
          for (let p = 0; p < u16(set); p++) {
            const record = set + 2 + p * (2 + size1 + size2);
            if (u16(record) === right) {
              total += xAdvance(format1, record + 2);
              found = true;
              break;
            }
          }
          if (found) break;
        } else {
          const c1 = classOf(table + u16(table + 8), left);
          const c2 = classOf(table + u16(table + 10), right);
          const class2Count = u16(table + 14);
          const record = table + 16 + (c1 * class2Count + c2) * (size1 + size2);
          total += xAdvance(format1, record);
          break;
        }
      }
    }
    return total;
  };
}

function glyphPath(glyph) {
  let d = "";
  let x = 0;
  let y = 0;
  let start = [0, 0];
  const to = (px, py) => {
    const nx = Math.round(px);
    const ny = Math.round(py);
    const delta = [nx - x, ny - y];
    x = nx;
    y = ny;
    return delta;
  };
  const nums = (list) => list.map((n, i) => (i > 0 && n >= 0 ? ` ${n}` : `${n}`)).join("");
  for (const c of glyph.path.commands) {
    if (c.type === "M") {
      const [dx, dy] = to(c.x, c.y);
      start = [x, y];
      d += `m${nums([dx, dy])}`;
    } else if (c.type === "L") {
      const [dx, dy] = to(c.x, c.y);
      if (dx !== 0 || dy !== 0) d += `l${nums([dx, dy])}`;
    } else if (c.type === "Q") {
      const cx = Math.round(c.x1) - x;
      const cy = Math.round(c.y1) - y;
      const [dx, dy] = to(c.x, c.y);
      d += `q${nums([cx, cy, dx, dy])}`;
    } else if (c.type === "Z") {
      d += "z";
      [x, y] = start;
    } else {
      throw new Error(`Unexpected glyph command ${c.type}`);
    }
  }
  return d;
}

// Kerning below this many font units per 1000 em is invisible at frame text sizes.
const KERN_THRESHOLD = 20;

function kerningClasses(chars, value) {
  const rows = chars.map((l) => chars.map((r) => value(l, r)));
  const classify = (vectors) => {
    const ids = new Map([[vectors[0].map(() => 0).join(), 0]]);
    return vectors.map((vector) => {
      const key = vector.join();
      if (!ids.has(key)) ids.set(key, ids.size);
      return ids.get(key);
    });
  };
  const leftIds = classify(rows);
  const rightIds = classify(chars.map((_, j) => rows.map((row) => row[j])));
  const leftCount = Math.max(...leftIds) + 1;
  const rightCount = Math.max(...rightIds) + 1;
  const values = new Array(leftCount * rightCount).fill(0);
  chars.forEach((_, i) => {
    chars.forEach((_, j) => {
      values[leftIds[i] * rightCount + rightIds[j]] = rows[i][j];
    });
  });
  const pick = (ids) =>
    Object.fromEntries(chars.map((c, i) => [c, ids[i]]).filter(([, id]) => id !== 0));
  return { left: pick(leftIds), right: pick(rightIds), columns: rightCount, values };
}

const fonts = {};
for (const { id, file } of FONTS) {
  const bytes = new Uint8Array(readFileSync(require.resolve(file)));
  const font = opentype.parse(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
  );
  const kern = gposKerning(woffTables(bytes).get("GPOS"));
  const glyphs = {};
  const indices = new Map();
  for (const char of CHARSET) {
    const glyph = font.charToGlyph(char);
    if (!glyph || glyph.index === 0) continue;
    indices.set(char, glyph.index);
    glyphs[char] = { a: glyph.advanceWidth, d: glyphPath(glyph) };
  }
  const scale = 1000 / font.unitsPerEm;
  const kerning = kerningClasses([...indices.keys()], (left, right) => {
    const value = kern(indices.get(left), indices.get(right));
    return Math.abs(value * scale) < KERN_THRESHOLD ? 0 : value;
  });
  fonts[id] = {
    unitsPerEm: font.unitsPerEm,
    capHeight: font.tables.os2.sCapHeight,
    glyphs,
    kerning,
  };
  console.log(
    `${id}: ${Object.keys(glyphs).length} glyphs, ${kerning.values.length} kerning cells`,
  );
}

const source = `// Generated by scripts/build-fonts.mjs from @fontsource (SIL Open Font License 1.1). Do not edit.
import type { FontId } from "../design/schema";
import type { FontData } from "../text/font";

export const FONTS: Readonly<Record<FontId, FontData>> = ${JSON.stringify(fonts)};
`;
writeFileSync(new URL("../src/generated/fonts.ts", import.meta.url), source);
