import { dataCodewords, interleave } from "./codewords";
import { DataTooLongError } from "./errors";
import { MASK_PATTERNS } from "./masks";
import { applyMask, drawFormat, template } from "./matrix";
import { byteUnits, optimalSegments, textUnits } from "./optimize";
import { penalty } from "./penalty";
import {
  describeSegment,
  type InputSegment,
  totalBits,
  UTF8_ECI,
  validateSegment,
} from "./segments";
import { dataCodewordCount, ECL_ORDER, MAX_VERSION, MIN_VERSION } from "./tables";
import type { EncodeOptions, ErrorCorrectionLevel, MaskPattern, QrCode } from "./types";

export function encodeText(text: string, options: EncodeOptions = {}): QrCode {
  const units = textUnits(text);
  const prefix: InputSegment[] =
    options.eci === true && units.some((u) => u.code > 0x7f)
      ? [{ mode: "eci", assignment: UTF8_ECI }]
      : [];
  return encodeWith((version) => [...prefix, ...optimalSegments(units, version)], options);
}

export function encodeBytes(bytes: Uint8Array, options: EncodeOptions = {}): QrCode {
  const units = byteUnits(bytes);
  return encodeWith((version) => optimalSegments(units, version), options);
}

export function encodeSegments(
  segments: readonly InputSegment[],
  options: EncodeOptions = {},
): QrCode {
  for (const segment of segments) validateSegment(segment);
  return encodeWith(() => segments, options);
}

type SegmentsFor = (version: number) => readonly InputSegment[];

function encodeWith(segmentsFor: SegmentsFor, options: EncodeOptions): QrCode {
  const minVersion = options.minVersion ?? MIN_VERSION;
  const maxVersion = options.maxVersion ?? MAX_VERSION;
  if (
    !Number.isInteger(minVersion) ||
    !Number.isInteger(maxVersion) ||
    minVersion < MIN_VERSION ||
    maxVersion > MAX_VERSION ||
    minVersion > maxVersion
  ) {
    throw new RangeError(`Invalid version range ${minVersion}..${maxVersion}`);
  }
  const mask = options.mask ?? "auto";
  if (mask !== "auto" && !MASK_PATTERNS.includes(mask)) {
    throw new RangeError(`Invalid mask ${String(mask)}`);
  }
  let ecl = options.ecl ?? "M";

  // The optimal segmentation changes only where character count field widths change.
  const byGroup = new Map<number, readonly InputSegment[]>();
  const segmentsAt = (version: number): readonly InputSegment[] => {
    const group = version <= 9 ? 0 : version <= 26 ? 1 : 2;
    let segments = byGroup.get(group);
    if (!segments) {
      segments = segmentsFor(version);
      byGroup.set(group, segments);
    }
    return segments;
  };

  let version = minVersion;
  let segments = segmentsAt(version);
  let bits = totalBits(segments, version);
  while (bits > dataCodewordCount(version, ecl) * 8) {
    if (version === maxVersion) {
      throw new DataTooLongError(bits, dataCodewordCount(version, ecl) * 8);
    }
    version++;
    segments = segmentsAt(version);
    bits = totalBits(segments, version);
  }

  if (options.boostEcl ?? true) {
    for (const higher of ECL_ORDER.slice(ECL_ORDER.indexOf(ecl) + 1)) {
      if (bits <= dataCodewordCount(version, higher) * 8) ecl = higher;
    }
  }

  return buildSymbol(segments, version, ecl, mask);
}

function buildSymbol(
  segments: readonly InputSegment[],
  version: number,
  ecl: ErrorCorrectionLevel,
  requestedMask: MaskPattern | "auto",
): QrCode {
  const { codewords, blocks, blockOfCodeword } = interleave(
    dataCodewords(segments, version, ecl),
    version,
    ecl,
  );
  const t = template(version);
  const { size, placement } = t;
  const unmasked = t.modules.slice();
  const codewordOf = new Int16Array(size * size).fill(-1);
  const bitCount = codewords.length * 8;
  for (let i = 0; i < bitCount; i++) {
    const index = placement[i] ?? 0;
    const codeword = i >>> 3;
    unmasked[index] = ((codewords[codeword] ?? 0) >>> (7 - (i & 7))) & 1;
    codewordOf[index] = codeword;
  }

  const render = (mask: MaskPattern): Uint8Array => {
    const modules = unmasked.slice();
    applyMask(t, modules, mask);
    drawFormat(t, modules, ecl, mask);
    return modules;
  };

  let mask: MaskPattern = 0;
  let modules: Uint8Array;
  if (requestedMask === "auto") {
    let best = Number.POSITIVE_INFINITY;
    modules = unmasked;
    for (const candidate of MASK_PATTERNS) {
      const masked = render(candidate);
      const score = penalty(masked, size);
      if (score < best) {
        best = score;
        mask = candidate;
        modules = masked;
      }
    }
  } else {
    mask = requestedMask;
    modules = render(mask);
  }

  return {
    version,
    size,
    ecl,
    mask,
    modules,
    kinds: t.kinds.slice(),
    codewordOf,
    blocks,
    blockOfCodeword,
    segments: segments.map(describeSegment),
  };
}
