import { worstContrast as measure } from "@quiet-render/check";
import type { Design } from "@quiet-render/render";
import { increaseContrast } from "../../../design/fixes";
import { colorFacts } from "../../../engine/facts";

// The level that reads well in poor light and on worn prints, above the scan check's own warning.
const HIGH_CONTRAST = 7;

/** The lowest contrast of any paint against the background, as the scan check measures it. */
export function worstContrast(design: Design): number {
  return measure(colorFacts(design)).worstContrast;
}

/** The same colours, each darkened (or lightened) just enough to stand out clearly. */
export const withHighContrast = (design: Design): Design => increaseContrast(design, HIGH_CONTRAST);
