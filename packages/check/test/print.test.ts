import { describe, expect, test } from "vitest";
import { cameraPixelsPerMm, estimatePrintSize, PRINT_MODEL } from "../src/print";

describe("print-size model", () => {
  test("a 66° camera analysing 1280 px at 25 cm sees about 3.9 px per mm", () => {
    expect(cameraPixelsPerMm()).toBeCloseTo(3.94, 2);
  });

  test("camera-limited: 2 px per module needs 0.63 mm modules", () => {
    const estimate = estimatePrintSize(65, 2);
    expect(estimate.limitedBy).toBe("camera");
    expect(estimate.moduleMm).toBeCloseTo(0.634, 3);
    expect(estimate.minSideCm).toBe(4.2);
  });

  test("print floor: a very robust design still needs 0.4 mm modules", () => {
    const estimate = estimatePrintSize(25, 1);
    expect(estimate.limitedBy).toBe("print_floor");
    expect(estimate.moduleMm).toBe(PRINT_MODEL.minModuleMm);
    expect(estimate.minSideCm).toBe(1);
  });

  test("a farther camera needs bigger modules", () => {
    const far = estimatePrintSize(65, 2, { ...PRINT_MODEL, scanDistanceMm: 300 });
    expect(far.moduleMm).toBeGreaterThan(estimatePrintSize(65, 2).moduleMm);
  });
});
