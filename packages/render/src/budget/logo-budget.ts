import { type Block, ModuleKind, type QrCode } from "@quiet-render/encoder";
import { MAX_LOGO_RATIO, MIN_LOGO_RATIO } from "../design/schema";
import { coveredModules, type LogoGeometry, logoArea } from "../layout/logo-area";

export type { LogoGeometry };

export const DEFAULT_SAFETY = 0.5;

/** ISO/IEC 18004 Table 9: small symbols spend these EC codewords on misdecode protection. */
const MISDECODE_PROTECTION: Readonly<Record<string, number>> = {
  "1-L": 3,
  "1-M": 2,
  "1-Q": 1,
  "1-H": 1,
  "2-L": 2,
  "3-L": 1,
};

/** Codeword errors the block is guaranteed to correct. */
function correctableErrors(qr: QrCode, block: Block): number {
  const protection = MISDECODE_PROTECTION[`${qr.version}-${qr.ecl}`] ?? 0;
  return Math.floor((block.ecCodewords - protection) / 2);
}

export function assertSafety(safety: number): void {
  if (!(safety >= 0 && safety <= 1)) throw new RangeError("safety must be between 0 and 1");
}

export interface BlockBudget {
  /** Codewords with at least one covered module. */
  readonly damaged: number;
  /** `floor(floor((ecCodewords - p) / 2) * safety)`, p being the misdecode protection codewords. */
  readonly allowed: number;
}

export interface LogoBudget {
  readonly blocks: readonly BlockBudget[];
  readonly coveredModules: number;
  readonly withinBudget: boolean;
  /** A finder, separator, timing, format, version or dark module is covered. */
  readonly functionCovered: boolean;
  /** Covered alignment patterns are a risk, not a rule: the decode check has the final word. */
  readonly alignmentCovered: boolean;
  readonly ok: boolean;
}

export function logoBudget(
  qr: QrCode,
  logo: LogoGeometry,
  safety: number = DEFAULT_SAFETY,
): LogoBudget {
  assertSafety(safety);
  const covered = coveredModules(qr.size, logoArea(qr.size, logo));
  const damagedCodewords = new Set<number>();
  let count = 0;
  let functionCovered = false;
  let alignmentCovered = false;
  for (let i = 0; i < covered.length; i++) {
    if (covered[i] !== 1) continue;
    count++;
    const kind = qr.kinds[i];
    if (kind === ModuleKind.Alignment) alignmentCovered = true;
    else if (kind !== ModuleKind.Data) functionCovered = true;
    const codeword = qr.codewordOf[i] as number;
    if (codeword >= 0) damagedCodewords.add(codeword);
  }
  const damaged = new Array<number>(qr.blocks.length).fill(0);
  for (const codeword of damagedCodewords) {
    const block = qr.blockOfCodeword[codeword] as number;
    damaged[block] = (damaged[block] as number) + 1;
  }
  const blocks = qr.blocks.map((block, i) => ({
    damaged: damaged[i] as number,
    allowed: Math.floor(correctableErrors(qr, block) * safety),
  }));
  const withinBudget = blocks.every((block) => block.damaged <= block.allowed);
  return {
    blocks,
    coveredModules: count,
    withinBudget,
    functionCovered,
    alignmentCovered,
    ok: withinBudget && !functionCovered,
  };
}

const STEPS = 1000;

/** The largest valid size ratio, in steps of 0.001, whose budget is `ok`; 0 when none is. */
export function maxLogoRatio(
  qr: QrCode,
  logo: Omit<LogoGeometry, "sizeRatio">,
  safety: number = DEFAULT_SAFETY,
): number {
  const fits = (step: number) => logoBudget(qr, { ...logo, sizeRatio: step / STEPS }, safety).ok;
  let lo = Math.round(MIN_LOGO_RATIO * STEPS);
  let hi = Math.round(MAX_LOGO_RATIO * STEPS);
  if (fits(hi)) return hi / STEPS;
  if (!fits(lo)) return 0;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (fits(mid)) lo = mid;
    else hi = mid;
  }
  return lo / STEPS;
}

/** The worst block's damaged codewords over its allowance: 1 is exactly at budget. */
export function logoUsage(qr: QrCode, logo: LogoGeometry): number {
  return logoBudget(qr, logo).blocks.reduce((worst, block) => {
    // A block with no allowance is over budget as soon as one codeword is covered.
    const share = block.allowed === 0 ? block.damaged * 2 : block.damaged / block.allowed;
    return Math.max(worst, share);
  }, 0);
}

/**
 * The largest size ratio up to `logo.sizeRatio`, in steps of 0.001, whose budget is `ok` and whose
 * usage stays below `threshold`; 0 when not even `MIN_LOGO_RATIO` does.
 */
export function quietLogoRatio(qr: QrCode, logo: LogoGeometry, threshold: number): number {
  const quiet = (step: number) => {
    const geometry = { ...logo, sizeRatio: step / STEPS };
    return logoBudget(qr, geometry).ok && logoUsage(qr, geometry) < threshold;
  };
  let lo = Math.round(MIN_LOGO_RATIO * STEPS);
  let hi = Math.round(Math.min(logo.sizeRatio, MAX_LOGO_RATIO) * STEPS);
  if (hi < lo || !quiet(lo)) return 0;
  if (quiet(hi)) return hi / STEPS;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (quiet(mid)) lo = mid;
    else hi = mid;
  }
  return lo / STEPS;
}
