import type { Rgb, RgbaImage } from "../image";
import { gaussianBlur } from "./blur";
import { type GlareSpot, glare } from "./glare";
import { jpegQuantize } from "./jpeg";
import { motionBlur } from "./motion";
import { addNoise } from "./noise";
import { downscale } from "./resample";
import { grayscale, lowLight, reduceContrast } from "./tone";
import { warp } from "./warp";

/** One degradation. Lengths are in pixels of the image at that point in the chain. */
export type Step =
  | { readonly op: "downscale"; readonly pixelsPerModule: number }
  | { readonly op: "blur"; readonly sigma: number }
  | { readonly op: "motion"; readonly length: number; readonly angleDeg: number }
  | { readonly op: "warp"; readonly rotateDeg: number; readonly perspective: number }
  | { readonly op: "noise"; readonly sigma: number }
  | { readonly op: "jpeg"; readonly quality: number }
  | { readonly op: "contrast"; readonly factor: number }
  | { readonly op: "lowLight"; readonly gamma: number; readonly gain: number }
  | ({ readonly op: "glare" } & GlareSpot)
  | { readonly op: "grayscale" };

export interface Chain {
  readonly image: RgbaImage;
  readonly pixelsPerModule: number;
}

export function applySteps(start: Chain, steps: readonly Step[], seed: number, fill: Rgb): Chain {
  let { image, pixelsPerModule } = start;
  steps.forEach((step, index) => {
    switch (step.op) {
      case "downscale": {
        const before = image.width;
        image = downscale(image, step.pixelsPerModule / pixelsPerModule);
        pixelsPerModule *= image.width / before;
        break;
      }
      case "blur":
        image = gaussianBlur(image, step.sigma);
        break;
      case "motion":
        image = motionBlur(image, step.length, step.angleDeg);
        break;
      case "warp":
        image = warp(image, step.rotateDeg, step.perspective, fill);
        break;
      case "noise":
        image = addNoise(image, step.sigma, (seed * 31 + index) >>> 0);
        break;
      case "jpeg":
        image = jpegQuantize(image, step.quality);
        break;
      case "contrast":
        image = reduceContrast(image, step.factor);
        break;
      case "lowLight":
        image = lowLight(image, step.gamma, step.gain);
        break;
      case "glare":
        image = glare(image, step);
        break;
      case "grayscale":
        image = grayscale(image);
        break;
    }
  });
  return { image, pixelsPerModule };
}
