export class TooLargeError extends Error {
  constructor() {
    super("Inflated data is over the limit");
    this.name = "TooLargeError";
  }
}

function hasStreams(): boolean {
  return typeof CompressionStream === "function" && typeof DecompressionStream === "function";
}

function concat(chunks: readonly Uint8Array[], length: number): Uint8Array {
  const out = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

/** zlib (RFC 1950) deflate, as `CompressionStream("deflate")` writes it. */
export async function deflate(bytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array> {
  if (!hasStreams()) {
    const { zlibSync } = await import("fflate");
    return zlibSync(bytes, { level: 9 });
  }
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function inflateStream(
  bytes: Uint8Array<ArrayBuffer>,
  maxBytes: number,
): Promise<Uint8Array> {
  const reader = new Blob([bytes])
    .stream()
    .pipeThrough(new DecompressionStream("deflate"))
    .getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return concat(chunks, length);
    length += value.length;
    if (length > maxBytes) {
      await reader.cancel();
      throw new TooLargeError();
    }
    chunks.push(value);
  }
}

async function inflateFallback(bytes: Uint8Array, maxBytes: number): Promise<Uint8Array> {
  const { Unzlib } = await import("fflate");
  const chunks: Uint8Array[] = [];
  let length = 0;
  let ended = false;
  const inflater = new Unzlib((chunk, final) => {
    length += chunk.length;
    if (length > maxBytes) throw new TooLargeError();
    chunks.push(chunk);
    ended = final;
  });
  inflater.push(bytes, true);
  if (!ended) throw new Error("Truncated deflate data");
  return concat(chunks, length);
}

/** Stops as soon as the output passes `maxBytes`, so a small bomb cannot fill memory. */
export function inflate(bytes: Uint8Array<ArrayBuffer>, maxBytes: number): Promise<Uint8Array> {
  return hasStreams() ? inflateStream(bytes, maxBytes) : inflateFallback(bytes, maxBytes);
}

export function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

const BASE64URL = /^[A-Za-z0-9_-]*$/;

export function fromBase64Url(text: string): Uint8Array<ArrayBuffer> | undefined {
  if (!BASE64URL.test(text) || text.length % 4 === 1) return undefined;
  const binary = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}
