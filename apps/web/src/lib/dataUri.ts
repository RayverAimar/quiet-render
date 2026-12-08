const PNG_URI = /^data:image\/png;base64,([A-Za-z0-9+/]+={0,2})$/;

/** The base64 part of a PNG data URI, or `undefined` when `uri` is anything else. */
export function pngBase64(uri: string): string | undefined {
  return PNG_URI.exec(uri)?.[1];
}

// Decoded by hand: the content policy's connect-src refuses fetching a data: URI.
function bytesOfDataUri(uri: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(uri.slice(uri.indexOf(",") + 1)), (char) => char.charCodeAt(0));
}

export function blobOfDataUri(uri: string): Blob {
  const type = uri.slice(5, uri.indexOf(",")).split(";")[0];
  return new Blob([bytesOfDataUri(uri)], type ? { type } : {});
}
