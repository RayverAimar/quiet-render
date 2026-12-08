import { parseHex } from "@quiet-render/check";

/** A ratio as the person reads it: one decimal, rounded down so it never passes a threshold it misses. */
export function displayRatio(ratio: number): number {
  return Math.floor(ratio * 10) / 10;
}

/** `from` moved `amount` (0–1) of the way to `to`. */
export function mix(from: string, to: string, amount: number): string {
  const a = parseHex(from);
  const b = parseHex(to);
  const part = (key: "r" | "g" | "b") => Math.round(a[key] + (b[key] - a[key]) * amount);
  const value = (part("r") << 16) | (part("g") << 8) | part("b");
  return `#${value.toString(16).padStart(6, "0")}`;
}
