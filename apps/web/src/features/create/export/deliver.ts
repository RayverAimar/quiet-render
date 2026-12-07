export function download(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  // The click only queues the download; revoking in the same task can cancel it.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function canCopyImages(): boolean {
  return typeof ClipboardItem !== "undefined" && Boolean(navigator.clipboard?.write);
}

/** Takes the promise, not the blob: Safari only allows a write that starts inside the tap. */
export function copyPng(png: Promise<Blob>): Promise<void> {
  return navigator.clipboard.write([new ClipboardItem({ "image/png": png })]);
}

function asFile(blob: Blob, name: string): File {
  return new File([blob], name, { type: blob.type });
}

export function canShareFiles(): boolean {
  if (!navigator.canShare) return false;
  return navigator.canShare({ files: [asFile(new Blob([], { type: "image/png" }), "qr.png")] });
}

export function shareFile(blob: Blob, name: string): Promise<void> {
  return navigator.share({ files: [asFile(blob, name)] });
}
