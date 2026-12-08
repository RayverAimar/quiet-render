// Draws the app icons, the same mark as `Mark` in src/app/brand.tsx, without any image tool.
import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

const INK = [0x15, 0x17, 0x1a];
// --accent-soft in the light theme.
const ACCENT = [0xcf, 0xe4, 0xe0];
const SAMPLES = 4;

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(bytes) {
  let c = 0xffffffff;
  for (const byte of bytes) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
}

function png(size, pixelAt) {
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const [r, g, b, a] = pixelAt(x, y);
      raw.set([r, g, b, a], y * (size * 4 + 1) + 1 + x * 4);
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function insideRounded(u, v, half, radius) {
  const dx = Math.max(Math.abs(u) - (half - radius), 0);
  const dy = Math.max(Math.abs(v) - (half - radius), 0);
  return dx * dx + dy * dy <= radius * radius;
}

/** `u`, `v` run -0.5..0.5 over the tile; sizes are shares of the tile's side. */
function sample(u, v, { radius, pupil, pupilRadius }) {
  if (!insideRounded(u, v, 0.5, radius)) return null;
  return insideRounded(u, v, pupil / 2, pupilRadius) ? ACCENT : INK;
}

function icon(size, shape) {
  return png(size, (x, y) => {
    const sum = [0, 0, 0, 0];
    for (let sy = 0; sy < SAMPLES; sy++) {
      for (let sx = 0; sx < SAMPLES; sx++) {
        const u = (x + (sx + 0.5) / SAMPLES) / size - 0.5;
        const v = (y + (sy + 0.5) / SAMPLES) / size - 0.5;
        const color = sample(u, v, shape);
        if (!color) continue;
        sum[0] += color[0];
        sum[1] += color[1];
        sum[2] += color[2];
        sum[3] += 1;
      }
    }
    if (sum[3] === 0) return [0, 0, 0, 0];
    const alpha = Math.round((sum[3] / (SAMPLES * SAMPLES)) * 255);
    return [sum[0] / sum[3], sum[1] / sum[3], sum[2] / sum[3], alpha].map(Math.round);
  });
}

// brand.tsx draws on a 24-unit grid: a 7-unit corner, a 10-unit pupil with a 3.5-unit corner.
const PUPIL = { pupil: 10 / 24, pupilRadius: 3.5 / 24 };
const ROUNDED = { radius: 7 / 24, ...PUPIL };
// Maskable icons are cropped by the system, so the tile is square and the pupil sits well inside.
const MASKABLE = { radius: 0, ...PUPIL };

const out = new URL("../public/icons/", import.meta.url);
mkdirSync(out, { recursive: true });
writeFileSync(new URL("icon-192.png", out), icon(192, ROUNDED));
writeFileSync(new URL("icon-512.png", out), icon(512, ROUNDED));
writeFileSync(new URL("maskable-512.png", out), icon(512, MASKABLE));
writeFileSync(new URL("apple-touch-icon.png", out), icon(180, MASKABLE));
