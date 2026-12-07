import { geo } from "@quiet-render/payloads";
import type { MessageKey } from "../../../../i18n/define";
import { content } from "../../messages/content";
import { compileWith, defineContent } from "../spec";
import { readMapLink } from "./mapLink";

const PLACE_PROBLEMS: Readonly<Record<"short_link" | "partial" | "none", MessageKey>> = {
  short_link: content.keys.geoShortLink,
  partial: content.keys.geoPartial,
  none: content.keys.geoNotFound,
};

function coordinate(raw: string): number {
  const text = raw.trim().replace(",", ".");
  return text === "" ? Number.NaN : Number(text);
}

const blank = (text: string) => text.trim() === "";

export default defineContent({
  type: "geo",
  label: content.keys.typeGeo,
  empty: { place: "", latitude: "", longitude: "" },
  filePrefix: "geo",
  name: (draft) => `${draft.latitude} ${draft.longitude}`,
  fields: [
    {
      key: "place",
      kind: "text",
      label: content.keys.geoPlace,
      placeholder: content.keys.geoPlacePlaceholder,
      hint: content.keys.geoHint,
      fills(value) {
        const reading = readMapLink(value);
        return reading.status === "found"
          ? { latitude: reading.latitude, longitude: reading.longitude }
          : undefined;
      },
      problem(value) {
        const { status } = readMapLink(value);
        return blank(value) || status === "found" ? undefined : PLACE_PROBLEMS[status];
      },
    },
    {
      key: "latitude",
      kind: "decimal",
      label: content.keys.geoLatitude,
      placeholder: content.keys.geoLatitudePlaceholder,
      half: true,
      when: (draft) => !blank(draft.latitude) || !blank(draft.longitude),
    },
    {
      key: "longitude",
      kind: "decimal",
      label: content.keys.geoLongitude,
      placeholder: content.keys.geoLongitudePlaceholder,
      half: true,
      when: (draft) => !blank(draft.latitude) || !blank(draft.longitude),
    },
  ],
  compile(draft) {
    if (blank(draft.latitude) && blank(draft.longitude)) {
      const reading = readMapLink(draft.place);
      if (reading.status !== "found") {
        // The place field says what is wrong with it; this only keeps the code from building.
        return { payload: "", issues: [{ field: "place", code: "required" }], warnings: [] };
      }
      return compileWith(geo, {
        latitude: Number(reading.latitude),
        longitude: Number(reading.longitude),
      });
    }
    return compileWith(geo, {
      latitude: coordinate(draft.latitude),
      longitude: coordinate(draft.longitude),
    });
  },
});
