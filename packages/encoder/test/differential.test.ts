import fc from "fast-check";
import { describe, expect, test } from "vitest";
import { encodeBytes, encodeText, getVersionCapacity } from "../src/index";
import { byteUnits, optimalSegments } from "../src/optimize";
import { penalty } from "../src/penalty";
import type { EncodeOptions, MaskPattern } from "../src/types";
import { ecl, longMixedText, mask, mixedText, SEED } from "./arbitraries";
import { differingModules, nayukiEcl, nayukiEncode, nayukiPenalty, textSegments } from "./oracle";

// Thousands of property runs against the oracle; under a parallel `pnpm test` they outlast 5 s.
describe("matches Nayuki's generator module for module", { timeout: 30_000 }, () => {
  test("mixed text across levels, masks, boost and ECI", () => {
    fc.assert(
      fc.property(
        mixedText,
        ecl,
        mask,
        fc.boolean(),
        fc.boolean(),
        fc.integer({ min: 1, max: 12 }),
        (text, level, m, boostEcl, eci, minVersion) => {
          const options: EncodeOptions = { ecl: level, mask: m, boostEcl, eci, minVersion };
          const ours = encodeText(text, options);
          const theirs = nayukiEncode(textSegments(text, ours.version, eci), options);
          expect(ours.version).toBe(theirs.version);
          expect(ours.ecl).toBe(nayukiEcl(theirs));
          expect(ours.mask).toBe(theirs.mask);
          expect(differingModules(ours, theirs)).toBe(0);
        },
      ),
      { seed: SEED, numRuns: 3000 },
    );
  });

  test("long mixed text in the larger version groups", () => {
    fc.assert(
      fc.property(longMixedText, ecl, mask, (text, level, m) => {
        const options: EncodeOptions = { ecl: level, mask: m };
        const ours = encodeText(text, options);
        const theirs = nayukiEncode(textSegments(text, ours.version), options);
        expect(ours.version).toBe(theirs.version);
        expect(ours.mask).toBe(theirs.mask);
        expect(differingModules(ours, theirs)).toBe(0);
      }),
      { seed: SEED, numRuns: 300 },
    );
  });

  test("binary payloads sized for every version up to 40", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 40 }),
        ecl,
        mask,
        fc.double({ min: 0.5, max: 1, noNaN: true }),
        fc.integer(),
        (version, level, m, fill, salt) => {
          const length = Math.max(1, Math.floor(getVersionCapacity(version, level, "byte") * fill));
          const bytes = Uint8Array.from({ length }, (_, i) => (i * 131 + salt) & 0xff);
          const options: EncodeOptions = { ecl: level, mask: m, minVersion: version };
          const ours = encodeBytes(bytes, options);
          const segments = optimalSegments(byteUnits(bytes), ours.version);
          const theirs = nayukiEncode(segments, options);
          expect(ours.version).toBe(theirs.version);
          expect(ours.mask).toBe(theirs.mask);
          expect(differingModules(ours, theirs)).toBe(0);
        },
      ),
      { seed: SEED, numRuns: 300 },
    );
  });

  test("penalty score of every mask equals Nayuki's", () => {
    fc.assert(
      fc.property(mixedText, ecl, fc.integer({ min: 1, max: 25 }), (text, level, minVersion) => {
        for (const m of [0, 1, 2, 3, 4, 5, 6, 7] as MaskPattern[]) {
          const options: EncodeOptions = { ecl: level, mask: m, minVersion };
          const ours = encodeText(text, options);
          const theirs = nayukiEncode(textSegments(text, ours.version), options);
          expect(penalty(ours.modules, ours.size)).toBe(nayukiPenalty(theirs));
        }
      }),
      { seed: SEED, numRuns: 250 },
    );
  });
});
