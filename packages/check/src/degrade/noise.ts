import { mapChannels, type RgbaImage } from "../image";
import { seededRandom } from "../random";

/** Additive Gaussian noise, `sigma` in 0–255 levels, one draw per pixel shared by R, G and B. */
export function addNoise(image: RgbaImage, sigma: number, seed: number): RgbaImage {
  if (sigma <= 0) return image;
  const random = seededRandom(seed);
  const draws = new Float32Array(image.width * image.height);
  for (let i = 0; i < draws.length; i++) draws[i] = random.normal() * sigma;
  return mapChannels(image, (value, pixel) => value + (draws[pixel] ?? 0));
}
