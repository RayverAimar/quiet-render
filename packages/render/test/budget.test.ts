import {
  type ErrorCorrectionLevel,
  ecCapacity,
  encodeText,
  ModuleKind,
  type QrCode,
} from "@quiet-render/encoder";
import fc from "fast-check";
import { describe, expect, test } from "vitest";
import {
  defaultDesign,
  type LogoGeometry,
  logoBudget,
  logoUsage,
  MAX_LOGO_RATIO,
  MIN_LOGO_RATIO,
  makeRoomForLogo,
  maxLogoRatio,
  quietLogoRatio,
} from "../src/index";
import { coveredModules, logoArea } from "../src/layout/logo-area";
import { SEED } from "./arbitraries";

const URL = "https://quiet-render.example/menu?mesa=12";
const atVersion = (version: number, ecl: ErrorCorrectionLevel = "H") =>
  encodeText(URL, { ecl, minVersion: version, boostEcl: false, mask: 0 });

const count = (mask: Uint8Array) => mask.reduce((sum, v) => sum + v, 0);

describe("coveredModules", () => {
  test("a square covers every cell it overlaps and none it only touches", () => {
    const area = logoArea(21, { sizeRatio: 5 / 21, padding: 1, shape: "square" });
    const covered = coveredModules(21, area);
    expect(count(covered)).toBe(49);
    expect(covered[7 * 21 + 7]).toBe(1);
    expect(covered[13 * 21 + 13]).toBe(1);
    expect(covered[6 * 21 + 10]).toBe(0);
    expect(covered[14 * 21 + 10]).toBe(0);
  });

  test("a circle covers a subset of its square, keeping the corners", () => {
    const logo = { sizeRatio: 0.3, padding: 1 };
    const square = coveredModules(45, logoArea(45, { ...logo, shape: "square" }));
    const rounded = coveredModules(45, logoArea(45, { ...logo, shape: "rounded" }));
    const circle = coveredModules(45, logoArea(45, { ...logo, shape: "circle" }));
    expect(count(circle)).toBeLessThan(count(rounded));
    expect(count(rounded)).toBeLessThan(count(square));
    for (let i = 0; i < square.length; i++) {
      if (circle[i]) expect(rounded[i]).toBe(1);
      if (rounded[i]) expect(square[i]).toBe(1);
    }
  });

  test("every covered cell overlaps the circle and every other cell does not", () => {
    const area = logoArea(33, { sizeRatio: 0.27, padding: 0.5, shape: "circle" });
    const covered = coveredModules(33, area);
    const r = area.outer.width / 2;
    const c = 33 / 2;
    for (let y = 0; y < 33; y++) {
      for (let x = 0; x < 33; x++) {
        const nx = Math.min(Math.max(c, x), x + 1);
        const ny = Math.min(Math.max(c, y), y + 1);
        expect(covered[y * 33 + x]).toBe(Math.hypot(nx - c, ny - c) < r - 1e-6 ? 1 : 0);
      }
    }
  });
});

function bruteDamage(qr: QrCode, logo: LogoGeometry): number[] {
  const covered = coveredModules(qr.size, logoArea(qr.size, logo));
  return qr.blocks.map(
    (block) =>
      block.codewordIndices.filter((codeword) => {
        for (let i = 0; i < covered.length; i++) {
          if (covered[i] && qr.codewordOf[i] === codeword) return true;
        }
        return false;
      }).length,
  );
}

describe("logoBudget", () => {
  test("counts damaged codewords per block", () => {
    const shapes = fc.constantFrom<LogoGeometry["shape"][]>("square", "rounded", "circle");
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 12 }),
        fc.constantFrom<ErrorCorrectionLevel[]>("L", "M", "Q", "H"),
        fc.double({ min: 0.05, max: 0.4, noNaN: true }),
        fc.double({ min: 0, max: 2, noNaN: true }),
        shapes,
        (version, ecl, sizeRatio, padding, shape) => {
          const qr = atVersion(version, ecl);
          const logo = { sizeRatio, padding, shape };
          const budget = logoBudget(qr, logo);
          expect(budget.blocks.map((block) => block.damaged)).toEqual(bruteDamage(qr, logo));
          expect(budget.blocks.map((block) => block.allowed)).toEqual(
            qr.blocks.map((block) => Math.floor(ecCapacity(block) * 0.5)),
          );
          expect(budget.ok).toBe(
            budget.blocks.every((block) => block.damaged <= block.allowed) &&
              !budget.functionCovered,
          );
        },
      ),
      { seed: SEED, numRuns: 60 },
    );
  });

  test("safety scales the allowance", () => {
    const qr = atVersion(5);
    const full = logoBudget(qr, { sizeRatio: 0.2, padding: 1, shape: "square" }, 1);
    expect(full.blocks.map((block) => block.allowed)).toEqual(qr.blocks.map(ecCapacity));
  });

  test.each([
    [1, "L", 2],
    [1, "M", 4],
    [2, "L", 4],
  ] as const)("leaves out misdecode protection codewords at %i-%s", (version, ecl, allowed) => {
    const qr = encodeText("HI", { ecl, minVersion: version, maxVersion: version, boostEcl: false });
    const budget = logoBudget(qr, { sizeRatio: 0.05, padding: 0, shape: "square" }, 1);
    expect(budget.blocks.map((block) => block.allowed)).toEqual(qr.blocks.map(() => allowed));
  });

  test("a centred logo at version 7 covers the centre alignment pattern as a risk, not a rule", () => {
    const qr = atVersion(7);
    const centre = qr.size >> 1;
    expect(qr.kinds[centre * qr.size + centre]).toBe(ModuleKind.Alignment);
    const budget = logoBudget(qr, { sizeRatio: 0.12, padding: 1, shape: "square" });
    expect(budget.alignmentCovered).toBe(true);
    expect(budget.functionCovered).toBe(false);
    expect(budget.ok).toBe(true);
  });

  test("a logo reaching the finders is never ok", () => {
    const qr = encodeText("HI", { ecl: "H" });
    expect(qr.version).toBe(1);
    const budget = logoBudget(qr, { sizeRatio: 0.4, padding: 2, shape: "square" }, 1);
    expect(budget.functionCovered).toBe(true);
    expect(budget.ok).toBe(false);
  });

  test("no logo area damages nothing", () => {
    const budget = logoBudget(atVersion(3), { sizeRatio: 0, padding: 0, shape: "circle" });
    expect(budget.coveredModules).toBe(0);
    expect(budget.ok).toBe(true);
  });
});

describe("maxLogoRatio", () => {
  test("is the exact boundary of the budget", () => {
    for (const version of [2, 5, 8, 12]) {
      for (const ecl of ["L", "H"] as const) {
        const qr = atVersion(version, ecl);
        const logo = { padding: 1, shape: "rounded" as const };
        const ratio = maxLogoRatio(qr, logo);
        if (ratio > 0) expect(logoBudget(qr, { ...logo, sizeRatio: ratio }).ok).toBe(true);
        const next = ratio === 0 ? MIN_LOGO_RATIO : ratio + 0.001;
        if (ratio < MAX_LOGO_RATIO)
          expect(logoBudget(qr, { ...logo, sizeRatio: next }).ok).toBe(false);
      }
    }
  });

  test("is 0, not a ratio below MIN_LOGO_RATIO, when a small symbol has almost no room", () => {
    const logo = { padding: 1, shape: "rounded" as const };
    for (const qr of [encodeText("x", { ecl: "M" }), atVersion(3, "L")]) {
      expect(logoBudget(qr, { ...logo, sizeRatio: MIN_LOGO_RATIO }).ok).toBe(false);
      expect(maxLogoRatio(qr, logo)).toBe(0);
    }
  });

  test("H leaves more room than L", () => {
    const logo = { padding: 1, shape: "square" as const };
    expect(maxLogoRatio(atVersion(6, "H"), logo)).toBeGreaterThan(
      maxLogoRatio(atVersion(6, "L"), logo),
    );
  });
});

describe("logoUsage", () => {
  test("is at most 1 exactly when the blocks are within budget", () => {
    const qr = atVersion(8, "H");
    for (const sizeRatio of [0.1, 0.2, 0.3]) {
      const logo = { sizeRatio, padding: 1, shape: "square" as const };
      expect(logoUsage(qr, logo) <= 1).toBe(logoBudget(qr, logo).withinBudget);
    }
    expect(logoUsage(qr, { sizeRatio: 0, padding: 0, shape: "square" })).toBe(0);
  });
});

describe("quietLogoRatio", () => {
  const logo = { sizeRatio: MAX_LOGO_RATIO, padding: 1, shape: "rounded" as const };

  test("is the last 0.001 step below the threshold", () => {
    for (const version of [5, 8, 12]) {
      const qr = atVersion(version, "H");
      const quiet = quietLogoRatio(qr, logo, 0.85);
      expect(quiet).toBeGreaterThan(0);
      expect(logoUsage(qr, { ...logo, sizeRatio: quiet })).toBeLessThan(0.85);
      expect(logoBudget(qr, { ...logo, sizeRatio: quiet }).ok).toBe(true);
      expect(logoUsage(qr, { ...logo, sizeRatio: quiet + 0.001 })).toBeGreaterThanOrEqual(0.85);
    }
  });

  test("never exceeds the size it starts from, nor the budget's own maximum", () => {
    const qr = atVersion(10, "H");
    expect(quietLogoRatio(qr, { ...logo, sizeRatio: 0.1 }, 0.85)).toBe(0.1);
    expect(quietLogoRatio(qr, logo, 1.01)).toBeLessThanOrEqual(maxLogoRatio(qr, logo));
  });

  test("is 0 when not even the smallest logo is quiet", () => {
    expect(quietLogoRatio(atVersion(3, "L"), logo, 0.85)).toBe(0);
    expect(quietLogoRatio(atVersion(10, "H"), { ...logo, sizeRatio: MIN_LOGO_RATIO / 2 }, 1)).toBe(
      0,
    );
  });
});

describe("makeRoomForLogo", () => {
  const design = {
    ...defaultDesign,
    logo: {
      assetId: "a",
      sizeRatio: 0.2,
      padding: 1,
      shape: "circle" as const,
      clearModules: true,
    },
  };

  test.each([0.15, 0.2, 0.25, 0.3])("finds the smallest symbol that fits a %s logo", (ratio) => {
    const room = makeRoomForLogo({ content: URL, ratio, design });
    expect(room).toBeDefined();
    if (!room) return;
    expect(room.budget.ok).toBe(true);
    expect(room.qr.version).toBe(room.encodeOptions.minVersion);
    expect(encodeText(URL, room.encodeOptions).modules).toEqual(room.qr.modules);
    const logo = { sizeRatio: ratio, padding: 1, shape: "circle" as const };
    const levels = ["H", "Q", "M", "L"] as const;
    for (let version = 1; version <= room.qr.version; version++) {
      for (const ecl of levels) {
        if (version === room.qr.version && ecl === room.qr.ecl) return;
        let qr: QrCode;
        try {
          qr = encodeText(URL, { ecl, minVersion: version, maxVersion: version, boostEcl: false });
        } catch {
          continue;
        }
        expect(logoBudget(qr, logo).ok, `v${version} ${ecl}`).toBe(false);
      }
    }
  });

  test("takes bytes and keeps the design's mask", () => {
    const room = makeRoomForLogo({
      content: new TextEncoder().encode(URL),
      ratio: 0.2,
      design: { ...design, mask: 5 },
    });
    expect(room?.qr.mask).toBe(5);
    expect(room?.encodeOptions.mask).toBe(5);
  });

  test.each([
    [0.01, 0.5],
    [0.41, 0.5],
    [Number.NaN, 0.5],
    [0.2, 1.5],
    [0.2, Number.NaN],
  ])("rejects ratio %s with safety %s", (ratio, safety) => {
    expect(() => makeRoomForLogo({ content: URL, ratio, design, safety })).toThrow(RangeError);
  });

  test("gives up when no symbol can hold the logo", () => {
    expect(makeRoomForLogo({ content: URL, ratio: 0.4, design, safety: 0.1 })).toBeUndefined();
  });
});
