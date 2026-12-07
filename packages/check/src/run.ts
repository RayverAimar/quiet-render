import {
  type AdvisoryResult,
  type Decoder,
  type Match,
  matchOf,
  type NamedDecoder,
} from "./decoder/types";
import { zxingDecoder } from "./decoder/zxing";
import { applySteps, type Chain } from "./degrade/pipeline";
import { flattenAlpha, type Rgb, type RgbaImage, WHITE } from "./image";
import { LAB_SUITE, LADDER_SEED, type LabCase, ladderSteps, PRINT_LADDER } from "./lab";
import { estimatePrintSize, type PrintResult } from "./print";
import type { DesignFacts } from "./static";
import { assertFacts, assertImage, assertPositive } from "./validate";
import { aggregate, type LabResult, type Verdict } from "./verdict";

export interface CheckInput {
  /** The image exactly as exported; transparency is judged over white. */
  readonly image: RgbaImage;
  /** Payload bytes the symbol must decode to. */
  readonly expected: Uint8Array;
  /** Image pixels per module. */
  readonly pixelsPerModule: number;
  readonly facts: DesignFacts;
  /** `false` skips the lab suite. */
  readonly lab?: boolean;
  /** Ladder rungs in pixels per module; an empty list skips the print estimate. */
  readonly ladder?: readonly number[];
}

export type CheckStep =
  | { readonly kind: "clean"; readonly match: Match }
  | { readonly kind: "lab"; readonly result: LabResult }
  | { readonly kind: "ladder"; readonly pixelsPerModule: number; readonly match: Match }
  | { readonly kind: "advisory"; readonly match: Match };

export interface CheckProgress {
  readonly completed: number;
  /** Upper bound: the ladder stops at its first failure; a failed clean decode skips the rest. */
  readonly total: number;
  readonly step: CheckStep;
}

export interface CheckOptions {
  /** The pass gate; defaults to zxing, which must be initialised first. */
  readonly decoder?: Decoder;
  /** Second opinion reported as info only, e.g. `jsqrDecoder(jsQR)`. */
  readonly advisory?: NamedDecoder;
  readonly signal?: AbortSignal;
  readonly onProgress?: (progress: CheckProgress) => void;
}

export interface CheckReport {
  readonly verdict: Verdict;
  readonly clean: Match;
  readonly lab: readonly LabResult[];
  readonly print: PrintResult;
  /** Present when an advisory decoder was given. */
  readonly advisory?: AdvisoryResult;
}

interface Session {
  readonly start: Chain;
  readonly fill: Rgb;
  readonly run: (target: RgbaImage, decoder?: Decoder) => Promise<Match>;
  readonly report: (step: CheckStep) => void;
}

const yieldToLoop = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

async function runLab(session: Session, cases: readonly LabCase[]): Promise<LabResult[]> {
  const lab: LabResult[] = [];
  for (const { id, category, steps, seed } of cases) {
    const degraded = applySteps(session.start, steps, seed, session.fill).image;
    const result = { id, category, match: await session.run(degraded) };
    lab.push(result);
    session.report({ kind: "lab", result });
  }
  return lab;
}

/** Largest rung first; the smallest rung before the first failure is the estimate. */
async function runLadder(
  session: Session,
  rungs: readonly number[],
  totalModules: number,
): Promise<PrintResult> {
  if (rungs.length === 0) return { status: "skipped" };
  let min: number | undefined;
  for (const pixelsPerModule of rungs) {
    const chain = applySteps(
      session.start,
      ladderSteps(pixelsPerModule),
      LADDER_SEED,
      session.fill,
    );
    const match = await session.run(chain.image);
    session.report({ kind: "ladder", pixelsPerModule, match });
    if (match !== "exact") break;
    min = pixelsPerModule;
  }
  return min === undefined
    ? { status: "unknown" }
    : { status: "estimated", estimate: estimatePrintSize(totalModules, min) };
}

export async function runCheck(
  input: CheckInput,
  options: CheckOptions = {},
): Promise<CheckReport> {
  assertImage(input.image);
  assertPositive("pixelsPerModule", input.pixelsPerModule);
  assertFacts(input.facts);
  const decode = options.decoder ?? zxingDecoder();
  const cases: readonly LabCase[] = input.lab === false ? [] : LAB_SUITE;
  const rungs = (input.ladder ?? PRINT_LADDER)
    .filter((p) => p <= input.pixelsPerModule)
    .sort((a, b) => b - a);
  const image = flattenAlpha(input.image, WHITE);
  const total = 1 + cases.length + rungs.length + (options.advisory ? 1 : 0);
  let completed = 0;

  const session: Session = {
    start: { image, pixelsPerModule: input.pixelsPerModule },
    fill: input.facts.background ?? WHITE,
    run: async (target, decoder = decode) => {
      options.signal?.throwIfAborted();
      await yieldToLoop();
      options.signal?.throwIfAborted();
      return matchOf(await decoder(target), input.expected);
    },
    report: (step) => {
      completed++;
      options.onProgress?.({ completed, total, step });
    },
  };

  const clean = await session.run(image);
  session.report({ kind: "clean", match: clean });
  const passedClean = clean === "exact";
  const lab = passedClean ? await runLab(session, cases) : [];
  const print: PrintResult = passedClean
    ? await runLadder(session, rungs, input.facts.totalModules)
    : { status: "skipped" };

  let advisory: AdvisoryResult | undefined;
  if (options.advisory) {
    const match = await session.run(image, options.advisory.decode);
    advisory = { decoder: options.advisory.name, match };
    session.report({ kind: "advisory", match });
  }

  const results = { clean, lab, print, ...(advisory && { advisory }) };
  return { verdict: aggregate(input.facts, { ...results, labTotal: cases.length }), ...results };
}
