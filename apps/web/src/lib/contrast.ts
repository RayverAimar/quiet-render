function channel(value: number): number {
  const c = value / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** WCAG 2 relative luminance of a `#rrggbb` colour. */
export function luminance(hex: string): number {
  const value = Number.parseInt(hex.slice(1), 16);
  return (
    0.2126 * channel((value >> 16) & 0xff) +
    0.7152 * channel((value >> 8) & 0xff) +
    0.0722 * channel(value & 0xff)
  );
}

/** WCAG 2 contrast ratio, 1 to 21, the same measure the scan check uses. */
export function contrastRatio(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (light + 0.05) / (dark + 0.05);
}

/** A ratio as the person reads it: one decimal, rounded down so it never passes a threshold it misses. */
export function displayRatio(ratio: number): number {
  return Math.floor(ratio * 10) / 10;
}

/** `from` moved `amount` (0–1) of the way to `to`. */
export function mix(from: string, to: string, amount: number): string {
  const a = Number.parseInt(from.slice(1), 16);
  const b = Number.parseInt(to.slice(1), 16);
  const part = (shift: number) => {
    const start = (a >> shift) & 0xff;
    return Math.round(start + (((b >> shift) & 0xff) - start) * amount);
  };
  const value = (part(16) << 16) | (part(8) << 8) | part(0);
  return `#${value.toString(16).padStart(6, "0")}`;
}
