import type { Match } from "./decoder/types";
import type { LabCaseId, StressCategory } from "./lab";

export type Severity = "error" | "warning" | "info";

type NoParams = Readonly<Record<string, never>>;

interface Entry<C extends string, S extends Severity, P> {
  readonly code: C;
  readonly severity: S;
  readonly params: Readonly<P>;
}

interface ContrastParams {
  readonly ratio: number;
  readonly paint: "foreground" | "eye";
  readonly index: number;
  readonly min: number;
}

export type Finding =
  | Entry<"decode_failed", "error", NoParams>
  | Entry<"decode_mismatch", "error", { case: "clean" | LabCaseId }>
  | Entry<"lab_case_failed", "warning", { case: LabCaseId; category: StressCategory }>
  | Entry<"contrast_too_low", "error", ContrastParams>
  | Entry<"contrast_borderline", "warning", ContrastParams>
  | Entry<"inverted_polarity", "warning", NoParams>
  | Entry<"quiet_zone_small", "warning", { modules: number; min: number }>
  | Entry<"module_scale_small", "warning", { scale: number; min: number }>
  | Entry<"logo_over_budget", "error", { usage: number }>
  | Entry<"logo_near_budget", "warning", { usage: number }>
  | Entry<
      "print_module_small",
      "warning",
      { moduleMm: number; minModuleMm: number; minSideCm: number }
    >
  | Entry<"print_size_unknown", "warning", NoParams>
  | Entry<"transparent_background", "info", NoParams>
  | Entry<"advisory_decode_failed", "info", { decoder: string; result: Exclude<Match, "exact"> }>;

export type FindingCode = Finding["code"];

interface FixEntry<C extends string, P> {
  readonly code: C;
  readonly params: Readonly<P>;
}

export type Fix =
  | FixEntry<"increase_contrast", { minRatio: number }>
  | FixEntry<"set_ecl_h", NoParams>
  | FixEntry<"shrink_logo", { maxRatio: number }>
  | FixEntry<"increase_quiet_zone", { modules: number }>
  | FixEntry<"increase_module_scale", { minScale: number }>
  | FixEntry<"disable_inverted", NoParams>
  | FixEntry<"enlarge_print_size", { minSideCm: number }>;

export type FixCode = Fix["code"];
