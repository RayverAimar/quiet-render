import { geo } from "@quiet-render/payloads";

export type MapLinkReading =
  | { readonly status: "found"; readonly latitude: string; readonly longitude: string }
  /** Short links only redirect to the place, and following them would mean a network request. */
  | { readonly status: "short_link" }
  /** Digits and separators only: a pair still being typed. */
  | { readonly status: "partial" }
  /** Two numbers, but not a latitude and a longitude. */
  | { readonly status: "out_of_range" }
  | { readonly status: "none" };

const NUMBER = String.raw`[-+]?\d{1,3}(?:\.\d+)?`;
const PAIR = new RegExp(String.raw`^\s*(${NUMBER})\s*[,;\s]\s*(${NUMBER})\s*$`);
// Decimal commas, as Spanish writes them: split by a semicolon, a space, or a comma between two decimals.
const COMMA_NUMBER = String.raw`[-+]?\d{1,3}(?:,\d+)?`;
const COMMA_DECIMAL = String.raw`[-+]?\d{1,3},\d+`;
// "-12,04" is a latitude being typed with a decimal comma, not the pair -12, 4; "0,0" and
// "90,180" are whole-degree pairs, as no decimal part starts with a non-zero digit after "0".
const COMMA_SINGLE = new RegExp(`^${COMMA_DECIMAL}$`);
const WHOLE_DEGREES = /^([-+]?\d{1,3}),(0|[1-9]\d{0,2})$/;
const COMMA_PAIRS = [
  new RegExp(String.raw`^(${COMMA_NUMBER})\s*(?:;|\s)\s*(${COMMA_NUMBER})$`),
  new RegExp(String.raw`^(${COMMA_DECIMAL}),\s*(${COMMA_DECIMAL})$`),
];
const DMS_PART = String.raw`(\d{1,3})°\s*(?:(\d{1,2})['′’]\s*)?(?:(\d{1,2}(?:[.,]\d+)?)["″”]\s*)?([NSEWO])`;
const DMS = new RegExp(String.raw`^${DMS_PART}[\s,;]*${DMS_PART}$`, "i");
// Google's !3d…!4d… is the pin itself; the @ segment is only the centre of the map.
const PIN = new RegExp(`!3d(${NUMBER})!4d(${NUMBER})`);
const CENTRE = new RegExp(`@(${NUMBER}),(${NUMBER})`);
const OSM_HASH = new RegExp(String.raw`map=\d+(?:\.\d+)?/(${NUMBER})/(${NUMBER})`);
const QUERY_KEYS = ["q", "query", "ll", "sll", "center", "destination", "daddr", "coordinate"];
const SHORT_HOSTS = new Set(["maps.app.goo.gl", "goo.gl", "waze.com"]);
const TYPING = /^[\d\s.,;+-]+$/;

function found(latitude: string, longitude: string): MapLinkReading {
  const lat = Number(latitude);
  const lng = Number(longitude);
  if (!(Math.abs(lat) <= 90 && Math.abs(lng) <= 180)) return { status: "out_of_range" };
  const clean = (text: string) => text.replace(/^\+/, "");
  return { status: "found", latitude: clean(latitude), longitude: clean(longitude) };
}

function pairIn(text: string): MapLinkReading | undefined {
  return match(PAIR, text.replace(/^loc:/i, ""));
}

function commaPairIn(text: string): MapLinkReading | undefined {
  for (const pattern of COMMA_PAIRS) {
    const groups = pattern.exec(text);
    if (groups) {
      const dot = (value: string | undefined) => (value as string).replace(",", ".");
      return found(dot(groups[1]), dot(groups[2]));
    }
  }
  return undefined;
}

function dmsValue(degrees: string, minutes = "0", seconds = "0", hemisphere = ""): number {
  const value = Number(degrees) + Number(minutes) / 60 + Number(seconds.replace(",", ".")) / 3600;
  return /[SWO]/i.test(hemisphere) ? -value : value;
}

/** 12°02'47"S 77°02'34"W, the form map apps show; Spanish writes O for west. */
function dmsIn(text: string): MapLinkReading | undefined {
  const groups = DMS.exec(text);
  if (!groups) return undefined;
  const first = dmsValue(groups[1] as string, groups[2], groups[3], groups[4]);
  const second = dmsValue(groups[5] as string, groups[6], groups[7], groups[8]);
  const firstIsLatitude = /[NS]/i.test(groups[4] as string);
  if (firstIsLatitude === /[NS]/i.test(groups[8] as string)) return undefined;
  const [lat, lng] = firstIsLatitude ? [first, second] : [second, first];
  const decimal = (value: number) => String(Number(value.toFixed(6)));
  return found(decimal(lat), decimal(lng));
}

function decoded(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

function match(pattern: RegExp, text: string): MapLinkReading | undefined {
  const groups = pattern.exec(text);
  return groups ? found(groups[1] as string, groups[2] as string) : undefined;
}

/** Pins and markers first; the centre of the map view is the fallback. */
function inUrl(url: URL): MapLinkReading | undefined {
  const path = decoded(url.pathname);
  const pin = match(PIN, path);
  if (pin) return pin;
  for (const key of QUERY_KEYS) {
    const value = url.searchParams.get(key);
    const pair = value === null ? undefined : pairIn(value.replace(/^ll\./, ""));
    if (pair) return pair;
  }
  const lat = url.searchParams.get("mlat");
  const lng = url.searchParams.get("mlon");
  const marker = lat && lng ? found(lat, lng) : undefined;
  return marker ?? match(CENTRE, path) ?? match(OSM_HASH, decoded(url.hash));
}

function parseUrl(text: string): URL | undefined {
  try {
    return new URL(/^[a-z][\w+.-]*:/i.test(text) ? text : `https://${text}`);
  } catch {
    return undefined;
  }
}

/** The place a pasted map link, `geo:` URI or "latitude, longitude" text points at. */
export function readMapLink(raw: string): MapLinkReading {
  const text = raw.trim();
  const whole = WHOLE_DEGREES.exec(text);
  if (whole) return found(whole[1] as string, whole[2] as string);
  if (COMMA_SINGLE.test(text)) return { status: "partial" };
  const pair = pairIn(text) ?? commaPairIn(text) ?? dmsIn(text);
  if (pair) return pair;
  const uri = geo.parse(text);
  if (uri) return found(String(uri.latitude), String(uri.longitude)) ?? { status: "none" };
  if (TYPING.test(text)) return { status: "partial" };
  const url = text.includes(".") ? parseUrl(text) : undefined;
  if (!url) return { status: "none" };
  const reading = inUrl(url);
  if (reading) return reading;
  const host = url.hostname.replace(/^www\./, "");
  const short = SHORT_HOSTS.has(host) && (host !== "waze.com" || url.pathname.startsWith("/ul/"));
  return short ? { status: "short_link" } : { status: "none" };
}
