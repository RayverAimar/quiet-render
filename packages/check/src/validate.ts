import type { Rgb, RgbaImage } from "./image";
import type { DesignFacts } from "./static";

export class CheckInputError extends RangeError {
  constructor(message: string) {
    super(message);
    this.name = "CheckInputError";
  }
}

export function assertPositive(name: string, value: number): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new CheckInputError(`${name} must be a finite number above 0, got ${value}`);
  }
}

// zxing reads width × height pixels whatever the buffer holds, so a short buffer reads stale heap.
export function assertImage(image: RgbaImage): void {
  const { width, height, data } = image;
  if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0) {
    throw new CheckInputError(`image size must be positive integers, got ${width}×${height}`);
  }
  if (data.length !== width * height * 4) {
    throw new CheckInputError(
      `image data holds ${data.length} bytes, ${width}×${height} RGBA needs ${width * height * 4}`,
    );
  }
}

const LEVELS: ReadonlySet<string> = new Set(["L", "M", "Q", "H"]);

function assertColor(name: string, color: Rgb): void {
  for (const channel of [color.r, color.g, color.b]) {
    if (!Number.isInteger(channel) || channel < 0 || channel > 255) {
      throw new CheckInputError(`${name} channels must be integers 0–255, got ${channel}`);
    }
  }
}

function assertNonNegative(name: string, value: number): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new CheckInputError(`${name} must be a finite number at least 0, got ${value}`);
  }
}

// Every check compares with < or >, so a NaN or a missing paint would pass silently.
export function assertFacts(facts: DesignFacts): void {
  if (facts.foreground.length === 0) throw new CheckInputError("foreground needs a paint");
  for (const color of facts.foreground) assertColor("foreground", color);
  for (const color of facts.eyes ?? []) assertColor("eyes", color);
  if (facts.background !== null) assertColor("background", facts.background);
  if (!LEVELS.has(facts.ecl)) throw new CheckInputError(`unknown level ${facts.ecl}`);
  assertNonNegative("quietZone", facts.quietZone);
  assertNonNegative("moduleScale", facts.moduleScale);
  assertPositive("totalModules", facts.totalModules);
  if (facts.printSideMm !== undefined) assertPositive("printSideMm", facts.printSideMm);
  if (facts.logo) {
    assertNonNegative("logo.usage", facts.logo.usage);
    assertNonNegative("logo.sizeRatio", facts.logo.sizeRatio);
    if (facts.logo.maxSizeRatio !== undefined) {
      assertNonNegative("logo.maxSizeRatio", facts.logo.maxSizeRatio);
    }
    if (facts.logo.quietSizeRatio !== undefined) {
      assertNonNegative("logo.quietSizeRatio", facts.logo.quietSizeRatio);
    }
  }
}
