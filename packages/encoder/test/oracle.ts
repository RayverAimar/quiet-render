import { optimalSegments, textUnits } from "../src/optimize";
import { type InputSegment, UTF8_ECI } from "../src/segments";
import type { EncodeOptions, ErrorCorrectionLevel, QrCode } from "../src/types";
import { qrcodegen } from "./vendor/qrcodegen";

type NayukiQr = qrcodegen.QrCode;

const ECC = {
  L: qrcodegen.QrCode.Ecc.LOW,
  M: qrcodegen.QrCode.Ecc.MEDIUM,
  Q: qrcodegen.QrCode.Ecc.QUARTILE,
  H: qrcodegen.QrCode.Ecc.HIGH,
} as const;

function toNayuki(segment: InputSegment): qrcodegen.QrSegment {
  switch (segment.mode) {
    case "numeric":
      return qrcodegen.QrSegment.makeNumeric(segment.text);
    case "alphanumeric":
      return qrcodegen.QrSegment.makeAlphanumeric(segment.text);
    case "byte":
      return qrcodegen.QrSegment.makeBytes(Array.from(segment.bytes));
    case "eci":
      return qrcodegen.QrSegment.makeEci(segment.assignment);
  }
}

/** The segments encodeText chose for the version it ended up at. */
export function textSegments(text: string, version: number, eci = false): InputSegment[] {
  const units = textUnits(text);
  const prefix: InputSegment[] =
    eci && units.some((u) => u.code > 0x7f) ? [{ mode: "eci", assignment: UTF8_ECI }] : [];
  return [...prefix, ...optimalSegments(units, version)];
}

export function nayukiEncode(segments: readonly InputSegment[], options: EncodeOptions): NayukiQr {
  const mask = options.mask ?? "auto";
  return qrcodegen.QrCode.encodeSegments(
    segments.map(toNayuki),
    ECC[options.ecl ?? "M"],
    options.minVersion ?? 1,
    options.maxVersion ?? 40,
    mask === "auto" ? -1 : mask,
    options.boostEcl ?? true,
  );
}

export function nayukiEcl(qr: NayukiQr): ErrorCorrectionLevel {
  const found = (Object.keys(ECC) as ErrorCorrectionLevel[]).find(
    (k) => ECC[k] === qr.errorCorrectionLevel,
  );
  if (!found) throw new Error("Unknown Nayuki level");
  return found;
}

export function nayukiPenalty(qr: NayukiQr): number {
  return (qr as unknown as { getPenaltyScore(): number }).getPenaltyScore();
}

export function differingModules(ours: QrCode, theirs: NayukiQr): number {
  if (ours.size !== theirs.size) return Number.POSITIVE_INFINITY;
  let diff = 0;
  for (let y = 0; y < ours.size; y++) {
    for (let x = 0; x < ours.size; x++) {
      if ((ours.modules[y * ours.size + x] === 1) !== theirs.getModule(x, y)) diff++;
    }
  }
  return diff;
}
