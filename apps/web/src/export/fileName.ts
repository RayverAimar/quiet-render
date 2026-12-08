import type { OutputSettings } from "../design/output";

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

const COORDINATES = /^geo\s+(-?\d+(?:\.\d+)?)[\s,]+(-?\d+(?:\.\d+)?)$/i;
const PHONE = /^(tel|sms|whatsapp)\s+(\+?[\d\s().-]+)$/i;
const TRACKING = /^(utm|fbclid|gclid|mc_)/i;

const hemisphere = (value: string, positive: string, negative: string): string =>
  value.startsWith("-") ? `${value.slice(1)}${negative}` : `${value}${positive}`;

function decoded(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

/** Coordinates by hemisphere and phone numbers as bare digits, so the name still reads as one. */
function readable(title: string): string {
  const geo = COORDINATES.exec(title);
  if (geo) return `geo ${hemisphere(geo[1] ?? "", "n", "s")} ${hemisphere(geo[2] ?? "", "e", "w")}`;
  const phone = PHONE.exec(title);
  if (phone) return `${phone[1]} ${(phone[2] ?? "").replace(/\D/g, "")}`;
  const [base = "", query = ""] = title.replace(/#.*$/, "").split("?");
  const kept = query.split("&").filter((pair) => pair && !TRACKING.test(pair));
  return [base, ...kept].join(" ");
}

/** A file name stem from the content's title: `https://menu.ejemplo.com` gives `menu-ejemplo-com`. */
export function fileStem(title: string, fallback = "qr"): string {
  const stem = readable(decoded(title.trim()))
    .replace(/^[a-z][a-z0-9+.-]*:\/\//i, "")
    .replace(/^www\./i, "")
    .toLowerCase()
    .replace(/[łøđðþßæœıħ]/g, (letter) => LATIN[letter] ?? letter)
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9.]+/g, "-")
    // A dot stays only inside a number, as in 12.0464.
    .replace(/(?<!\d)\.|\.(?!\d)/g, "-")
    .replace(/-{2,}/g, "-")
    .slice(0, MAX_LENGTH)
    .replace(/^[-.]+|[-.]+$/g, "");
  return stem || fallback;
}

/** The size a file is made at, for its name: `1024px` or `5cm`, so two sizes never collide. */
export function sizeSuffix(output: Pick<OutputSettings, "unit" | "px" | "cm">): string {
  return output.unit === "px" ? `${output.px}px` : `${String(output.cm).replace(".", "-")}cm`;
}
