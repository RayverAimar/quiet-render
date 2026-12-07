import type { Step } from "./degrade/pipeline";

export type StressCategory = "resolution" | "optics" | "lighting" | "geometry" | "compression";

interface CaseShape {
  readonly id: string;
  readonly category: StressCategory;
  readonly seed: number;
  readonly steps: readonly Step[];
}

const scale = (pixelsPerModule: number): Step => ({ op: "downscale", pixelsPerModule });

/** The standard suite, mild to harsh. Ids are stable codes the app translates. */
export const LAB_SUITE = [
  {
    id: "sharp_6ppm",
    category: "resolution",
    seed: 101,
    steps: [scale(6), { op: "blur", sigma: 0.5 }],
  },
  {
    id: "grayscale_jpeg",
    category: "compression",
    seed: 102,
    steps: [scale(6), { op: "grayscale" }, { op: "jpeg", quality: 70 }],
  },
  {
    id: "tilt_small",
    category: "geometry",
    seed: 103,
    steps: [scale(6), { op: "warp", rotateDeg: 6, perspective: 0.06 }, { op: "blur", sigma: 0.6 }],
  },
  {
    id: "noise_jpeg",
    category: "compression",
    seed: 104,
    steps: [scale(5), { op: "noise", sigma: 8 }, { op: "jpeg", quality: 60 }],
  },
  {
    id: "contrast_low",
    category: "lighting",
    seed: 105,
    steps: [
      scale(5),
      { op: "contrast", factor: 0.35 },
      { op: "blur", sigma: 0.8 },
      { op: "noise", sigma: 10 },
      { op: "jpeg", quality: 60 },
    ],
  },
  {
    id: "low_light",
    category: "lighting",
    seed: 106,
    steps: [
      scale(5),
      { op: "lowLight", gamma: 2, gain: 0.4 },
      { op: "noise", sigma: 12 },
      { op: "jpeg", quality: 55 },
    ],
  },
  {
    id: "glare",
    category: "lighting",
    seed: 107,
    steps: [
      scale(5),
      { op: "glare", x: 0.38, y: 0.42, radius: 0.22, strength: 0.8 },
      { op: "blur", sigma: 0.5 },
    ],
  },
  {
    id: "motion",
    category: "optics",
    seed: 108,
    steps: [scale(5), { op: "motion", length: 3, angleDeg: 25 }, { op: "noise", sigma: 3 }],
  },
  {
    id: "defocus",
    category: "optics",
    seed: 109,
    steps: [scale(5), { op: "blur", sigma: 1.2 }, { op: "noise", sigma: 3 }],
  },
  {
    id: "small_3ppm",
    category: "resolution",
    seed: 110,
    steps: [
      scale(3),
      { op: "blur", sigma: 0.5 },
      { op: "noise", sigma: 4 },
      { op: "jpeg", quality: 75 },
    ],
  },
  {
    id: "perspective",
    category: "geometry",
    seed: 111,
    steps: [
      scale(4),
      { op: "warp", rotateDeg: 10, perspective: 0.07 },
      { op: "blur", sigma: 0.6 },
      { op: "noise", sigma: 4 },
    ],
  },
  {
    id: "phone_dim",
    category: "lighting",
    seed: 112,
    steps: [
      scale(5),
      { op: "warp", rotateDeg: 4, perspective: 0.04 },
      { op: "lowLight", gamma: 1.6, gain: 0.5 },
      { op: "contrast", factor: 0.6 },
      { op: "blur", sigma: 0.7 },
      { op: "noise", sigma: 10 },
      { op: "jpeg", quality: 60 },
    ],
  },
  {
    id: "small_2ppm",
    category: "resolution",
    seed: 113,
    steps: [
      scale(2.2),
      { op: "blur", sigma: 0.5 },
      { op: "noise", sigma: 4 },
      { op: "jpeg", quality: 70 },
    ],
  },
  {
    id: "harsh",
    category: "optics",
    seed: 114,
    steps: [
      scale(3),
      { op: "warp", rotateDeg: 6, perspective: 0.04 },
      { op: "motion", length: 2, angleDeg: 70 },
      { op: "glare", x: 0.62, y: 0.55, radius: 0.2, strength: 0.6 },
      { op: "lowLight", gamma: 1.3, gain: 0.7 },
      { op: "noise", sigma: 8 },
      { op: "jpeg", quality: 50 },
    ],
  },
] as const satisfies readonly CaseShape[];

export type LabCaseId = (typeof LAB_SUITE)[number]["id"];

export interface LabCase extends CaseShape {
  readonly id: LabCaseId;
}

/** Pixels per module for the print-size ladder, largest first. */
export const PRINT_LADDER: readonly number[] = [6, 5, 4, 3.5, 3, 2.5, 2.2, 2, 1.8, 1.6, 1.4];

/** The camera chain applied at every ladder rung. */
export function ladderSteps(pixelsPerModule: number): readonly Step[] {
  return [
    scale(pixelsPerModule),
    { op: "blur", sigma: 0.6 },
    { op: "noise", sigma: 5 },
    { op: "jpeg", quality: 70 },
  ];
}

export const LADDER_SEED = 201;
