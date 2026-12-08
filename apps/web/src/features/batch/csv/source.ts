const TEXT_EXTENSIONS = /\.(?:csv|tsv|txt)$/i;
const TEXT_TYPES = /^(?:text\/|application\/(?:csv|vnd\.ms-excel)$)/i;
// A share of replacement characters this high means the bytes were never text.
const MAX_UNREADABLE = 0.01;

/** A spreadsheet export by name or type; an image or a workbook is turned away before reading. */
export function isCsvFile({
  name,
  type,
}: {
  readonly name: string;
  readonly type: string;
}): boolean {
  return TEXT_EXTENSIONS.test(name) || TEXT_TYPES.test(type);
}

/** Text decoded from binary bytes: NUL characters, or many bytes that were not UTF-8. */
export function looksBinary(text: string): boolean {
  if (text.includes("\0")) return true;
  let unreadable = 0;
  for (const char of text) if (char === "�") unreadable++;
  return unreadable > Math.max(1, text.length * MAX_UNREADABLE);
}
