const SIGNATURE_LENGTH = 8;
const INCHES_PER_METRE = 1 / 0.0254;

let table: Uint32Array | undefined;

function crcTable(): Uint32Array {
  if (table) return table;
  table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
}

export function crc32(bytes: Uint8Array): number {
  const lookup = crcTable();
  let crc = 0xffffffff;
  for (const byte of bytes) crc = (lookup[(crc ^ byte) & 0xff] ?? 0) ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}

function typeAt(png: Uint8Array, offset: number): string {
  return String.fromCharCode(...png.subarray(offset + 4, offset + 8));
}

/**
 * The PNG with a `pHYs` chunk saying how many pixels make an inch, so print software places it at
 * its physical size. Canvas encoders leave it out; one already there is replaced.
 */
export function withPngDensity(png: Uint8Array, dpi: number): Uint8Array<ArrayBuffer> {
  if (!(dpi > 0) || !Number.isFinite(dpi)) throw new RangeError("dpi must be a number above 0");
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
  if (typeAt(png, SIGNATURE_LENGTH) !== "IHDR") throw new TypeError("Not a PNG file");
  const perMetre = Math.round(dpi * INCHES_PER_METRE);
  const data = new Uint8Array(9);
  const fields = new DataView(data.buffer);
  fields.setUint32(0, perMetre);
  fields.setUint32(4, perMetre);
  data[8] = 1;

  const parts: Uint8Array[] = [png.subarray(0, SIGNATURE_LENGTH)];
  for (let offset = SIGNATURE_LENGTH; offset < png.length; ) {
    const end = offset + 12 + view.getUint32(offset);
    const type = typeAt(png, offset);
    if (type !== "pHYs") parts.push(png.subarray(offset, end));
    // pHYs must come before the image data; right after the header is always valid.
    if (type === "IHDR") parts.push(chunk("pHYs", data));
    offset = end;
  }
  const out = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

/** Pixels per inch from a PNG's `pHYs` chunk, or `undefined` when it has none in metres. */
export function pngDensity(png: Uint8Array): number | undefined {
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
  for (let offset = SIGNATURE_LENGTH; offset + 12 <= png.length; ) {
    const length = view.getUint32(offset);
    if (typeAt(png, offset) === "pHYs" && png[offset + 16] === 1) {
      return view.getUint32(offset + 8) / INCHES_PER_METRE;
    }
    offset += 12 + length;
  }
  return undefined;
}
