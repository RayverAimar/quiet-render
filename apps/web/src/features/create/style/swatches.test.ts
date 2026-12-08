import { expect, test } from "vitest";
import { translator } from "../../../i18n/catalog";
import { SUGGESTED_PAINTS, swatchNames } from "./swatches";

test("suggested swatches carry a human name and their hex in both languages", () => {
  expect(swatchNames(translator("es"), SUGGESTED_PAINTS)["#1d6a64"]).toBe(
    "Azul petróleo (#1d6a64)",
  );
  expect(swatchNames(translator("en"), SUGGESTED_PAINTS)["#1f3a5f"]).toBe("Navy (#1f3a5f)");
});
