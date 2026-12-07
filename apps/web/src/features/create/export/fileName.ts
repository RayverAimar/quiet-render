const MAX_LENGTH = 48;

// Latin letters that NFKD leaves whole, so stripping marks alone would drop them.
const LATIN: Readonly<Record<string, string>> = {
  ł: "l",
  ø: "o",
  đ: "d",
  ð: "d",
  þ: "th",
  ß: "ss",
  æ: "ae",
  œ: "oe",
  ı: "i",
  ħ: "h",
};

/** A file name stem from the content's title: `https://menu.ejemplo.com` gives `menu-ejemplo-com`. */
export function fileStem(title: string, fallback = "qr"): string {
  const stem = title
    .trim()
    .replace(/^[a-z][a-z0-9+.-]*:\/\//i, "")
    .replace(/^www\./i, "")
    .replace(/[?#].*$/, "")
    .toLowerCase()
    .replace(/[łøđðþßæœıħ]/g, (letter) => LATIN[letter] ?? letter)
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, MAX_LENGTH)
    .replace(/^-+|-+$/g, "");
  return stem || fallback;
}
