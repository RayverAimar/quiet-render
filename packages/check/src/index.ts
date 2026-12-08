export type { Finding, FindingCode, Fix, FixCode, Severity } from "./codes";
export { contrastRatio, parseHex, relativeLuminance } from "./color";
export { type JsqrFunction, jsqrDecoder } from "./decoder/jsqr";
export type {
  AdvisoryResult,
  Decoded,
  Decoder,
  Match,
  NamedDecoder,
} from "./decoder/types";
export {
  decodeZxing,
  initZxing,
  isZxingReady,
  ZxingNotReadyError,
  type ZxingOptions,
  type ZxingWasmSource,
} from "./decoder/zxing";
export type { Rgb, RgbaImage } from "./image";
export type { LabCaseId, StressCategory } from "./lab";
export { PRINT_MODEL, type PrintEstimate, type PrintResult } from "./print";
export {
  type CheckInput,
  type CheckOptions,
  type CheckProgress,
  type CheckReport,
  type CheckStep,
  runCheck,
} from "./run";
export {
  type ColorFacts,
  checkStatic,
  type DesignFacts,
  type LogoFacts,
  type StaticMetrics,
  type StaticReport,
  THRESHOLDS,
  worstContrast,
} from "./static";
export { CheckInputError } from "./validate";
export type { LabResult, Level, Verdict } from "./verdict";
