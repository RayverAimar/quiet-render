import {
  type ColorFacts,
  type DesignFacts,
  type LogoFacts,
  parseHex,
  type Rgb,
  THRESHOLDS,
} from "@quiet-render/check";
import type { QrCode } from "@quiet-render/encoder";
import {
  type Design,
  type Logo,
  logoUsage,
  maxLogoRatio,
  type Paint,
  quietLogoRatio,
} from "@quiet-render/render";

function colorsOf(paint: Paint): Rgb[] {
  return paint.type === "solid"
    ? [parseHex(paint.color)]
    : paint.stops.map((stop) => parseHex(stop.color));
}

function logoFacts(qr: QrCode, logo: Logo): LogoFacts {
  const usage = logoUsage(qr, logo);
  return {
    usage,
    sizeRatio: logo.sizeRatio,
    maxSizeRatio: maxLogoRatio(qr, logo),
    ...(usage >= THRESHOLDS.logoWarning && {
      quietSizeRatio: quietLogoRatio(qr, logo, THRESHOLDS.logoWarning),
    }),
  };
}

/** The design's paints as the scan check measures their contrast. */
export function colorFacts(design: Design): ColorFacts {
  const [first, ...rest] = colorsOf(design.foreground);
  if (!first) throw new TypeError("A paint has at least one colour");
  const eyes = [design.eyes.framePaint, design.eyes.pupilPaint].flatMap((paint) =>
    paint ? colorsOf(paint) : [],
  );
  return {
    foreground: [first, ...rest],
    ...(eyes.length > 0 && { eyes }),
    background: design.background.type === "solid" ? parseHex(design.background.color) : null,
  };
}

/** The design in the plain numbers the scan check judges. */
export function factsFor(design: Design, qr: QrCode, printSideMm?: number): DesignFacts {
  return {
    ...colorFacts(design),
    quietZone: design.quietZone,
    moduleScale: design.modules.scale,
    ecl: qr.ecl,
    ...(design.logo && { logo: logoFacts(qr, design.logo) }),
    totalModules: qr.size + 2 * design.quietZone,
    ...(printSideMm !== undefined && { printSideMm }),
  };
}
