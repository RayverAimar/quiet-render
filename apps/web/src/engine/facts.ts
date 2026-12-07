import type { DesignFacts, LogoFacts, Rgb } from "@quiet-render/check";
import type { QrCode } from "@quiet-render/encoder";
import {
  type Design,
  type Logo,
  type LogoGeometry,
  logoBudget,
  maxLogoRatio,
  type Paint,
} from "@quiet-render/render";

function rgb(hex: string): Rgb {
  const value = Number.parseInt(hex.slice(1), 16);
  return { r: (value >> 16) & 0xff, g: (value >> 8) & 0xff, b: value & 0xff };
}

function colorsOf(paint: Paint): Rgb[] {
  return paint.type === "solid" ? [rgb(paint.color)] : paint.stops.map((stop) => rgb(stop.color));
}

/** The worst block's damaged codewords over its allowance: 1 is exactly at budget. */
export function logoUsage(qr: QrCode, logo: LogoGeometry): number {
  return logoBudget(qr, logo).blocks.reduce((worst, block) => {
    // A block with no allowance is over budget as soon as one codeword is covered.
    const share = block.allowed === 0 ? block.damaged * 2 : block.damaged / block.allowed;
    return Math.max(worst, share);
  }, 0);
}

function logoFacts(qr: QrCode, logo: Logo): LogoFacts {
  return {
    usage: logoUsage(qr, logo),
    sizeRatio: logo.sizeRatio,
    maxSizeRatio: maxLogoRatio(qr, logo),
  };
}

/** The design in the plain numbers the scan check judges. */
export function factsFor(design: Design, qr: QrCode, printSideMm?: number): DesignFacts {
  const [first, ...rest] = colorsOf(design.foreground);
  if (!first) throw new TypeError("A paint has at least one colour");
  const eyes = [design.eyes.framePaint, design.eyes.pupilPaint].flatMap((paint) =>
    paint ? colorsOf(paint) : [],
  );
  return {
    foreground: [first, ...rest],
    ...(eyes.length > 0 && { eyes }),
    background: design.background.type === "solid" ? rgb(design.background.color) : null,
    quietZone: design.quietZone,
    moduleScale: design.modules.scale,
    ecl: qr.ecl,
    ...(design.logo && { logo: logoFacts(qr, design.logo) }),
    totalModules: qr.size + 2 * design.quietZone,
    ...(printSideMm !== undefined && { printSideMm }),
  };
}
