import { geo } from "@quiet-render/payloads";
import type { MessageKey } from "../../i18n/define";
import { content } from "../messages";
import { compileWith, defineContent } from "../spec";
import { type MapLinkReading, readMapLink } from "./mapLink";

const PLACE_PROBLEMS: Readonly<Record<Exclude<MapLinkReading["status"], "found">, MessageKey>> = {
  short_link: content.keys.geoShortLink,
  partial: content.keys.geoPartial,
  out_of_range: content.keys.geoOutOfRange,
  none: content.keys.geoNotFound,
};

function coordinate(raw: string): number {
  const text = raw.trim().replace(",", ".");
  return text === "" ? Number.NaN : Number(text);
}

const blank = (text: string) => text.trim() === "";

/** The numbers the place field put in, which belong to it and leave with it. */
function filledFrom(place: string, latitude: string, longitude: string): boolean {
  const reading = readMapLink(place);
  return (
    reading.status === "found" && reading.latitude === latitude && reading.longitude === longitude
  );
}

export default defineContent({
  type: "geo",
  label: content.keys.typeGeo,
  empty: { place: "", latitude: "", longitude: "" },
  filePrefix: "geo",
  moreLabel: content.keys.geoNumbers,
  name: (draft) => `${draft.latitude} ${draft.longitude}`,
  fields: [
    {
      key: "place",
      kind: "text",
      label: content.keys.geoPlace,
      placeholder: content.keys.geoPlacePlaceholder,
      hint: content.keys.geoHint,
      either: content.keys.geoEither,
      fills(value, draft) {
        const reading = readMapLink(value);
        if (reading.status === "found") {
          return { latitude: reading.latitude, longitude: reading.longitude };
        }
        return filledFrom(draft.place, draft.latitude, draft.longitude)
          ? { latitude: "", longitude: "" }
          : undefined;
      },
      problem(value) {
        const { status } = readMapLink(value);
        return blank(value) || status === "found" ? undefined : PLACE_PROBLEMS[status];
      },
      typing: (value) => readMapLink(value).status === "partial",
    },
    {
      key: "latitude",
      kind: "decimal",
      label: content.keys.geoLatitude,
      placeholder: content.keys.geoLatitudePlaceholder,
      either: content.keys.geoEither,
      half: true,
      more: true,
    },
    {
      key: "longitude",
      kind: "decimal",
      label: content.keys.geoLongitude,
      placeholder: content.keys.geoLongitudePlaceholder,
      either: content.keys.geoEither,
      half: true,
      more: true,
    },
  ],
  compile(draft) {
    if (blank(draft.latitude) && blank(draft.longitude)) {
      const reading = readMapLink(draft.place);
      if (reading.status !== "found") {
        // The place field says what is wrong with it; the code only tells a half-typed pair,
        // still missing a number, from a value that needs fixing.
        const code =
          reading.status === "partial" || blank(draft.place) ? "required" : "url.invalid";
        return { payload: "", issues: [{ field: "place", code }], warnings: [] };
      }
      return compileWith(geo, {
        latitude: Number(reading.latitude),
        longitude: Number(reading.longitude),
      });
    }
    const compiled = compileWith(geo, {
      latitude: coordinate(draft.latitude),
      longitude: coordinate(draft.longitude),
    });
    // The numbers may sit folded away; a note about them belongs where the place was given.
    if (blank(draft.place)) return compiled;
    const warnings = compiled.warnings.map((warning) => ({ ...warning, field: "place" }));
    return { ...compiled, warnings };
  },
});
