import { type Design, encodeForDesign, type Purpose } from "@quiet-render/render";

/** The design raised to the largest version any payload needs, so every file of a batch has the same grid, frame and height. */
export function uniformDesign(
  payloads: readonly string[],
  design: Design,
  purpose: Purpose,
): Design {
  let version = design.minVersion;
  for (const payload of payloads) {
    try {
      version = Math.max(version, encodeForDesign(payload, design, purpose).version);
    } catch {
      // Too long: the row is skipped later and must not decide the grid.
    }
  }
  return version === design.minVersion ? design : { ...design, minVersion: version };
}
