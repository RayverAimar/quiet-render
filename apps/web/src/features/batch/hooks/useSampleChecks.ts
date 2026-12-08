import type { Purpose } from "@quiet-render/render";
import { useMemo } from "react";
import { pixelSize } from "../../../design/output";
import { type ExportGate, exportGate } from "../../../design/verdict";
import { type ScanCheck, useScanChecks } from "../../../engine/useScanCheck";
import type { Sample } from "../rows/analyze";
import type { BatchDesign } from "./useBatchDesign";

export interface SampleCheck {
  readonly sample: Sample;
  readonly check: ScanCheck;
}

const STRICTNESS: Readonly<Record<ExportGate, number>> = { open: 0, confirm: 1, blocked: 2 };

/** The scan check on each sample row, and the strictest export gate among them. */
export function useSampleChecks(
  samples: readonly Sample[],
  current: BatchDesign,
  purpose: Purpose,
): { readonly checks: SampleCheck[]; readonly gate: ExportGate } {
  const texts = useMemo(() => samples.map((sample) => sample.row.payload), [samples]);
  const results = useScanChecks(texts, current.design, {
    purpose,
    width: pixelSize(current.output).width,
    logo: current.logo,
  });
  const checks = samples.flatMap((sample, n) => {
    const check = results[n];
    return check ? [{ sample, check }] : [];
  });
  const gate = checks.reduce<ExportGate>((strictest, { check }) => {
    const next = check.status === "done" ? exportGate(check.report.verdict) : "open";
    return STRICTNESS[next] > STRICTNESS[strictest] ? next : strictest;
  }, "open");
  return { checks, gate };
}
