import { expect, test } from "vitest";
import { readMapLink } from "./mapLink";

const LIMA = { status: "found", latitude: "-12.0464", longitude: "-77.0428" };

test.each([
  ["-12.0464, -77.0428"],
  ["  -12.0464 -77.0428 "],
  ["geo:-12.0464,-77.0428?z=15"],
  ["https://www.google.com/maps/place/Lima/@-12.0464,-77.0428,15z"],
  ["google.com/maps/@-12.0464,-77.0428,17z"],
  ["https://maps.google.com/?q=-12.0464,-77.0428"],
  ["https://www.google.com/maps/search/?api=1&query=-12.0464%2C-77.0428"],
  ["https://maps.apple.com/?ll=-12.0464,-77.0428&q=Lima"],
  ["https://www.openstreetmap.org/?mlat=-12.0464&mlon=-77.0428#map=15/-12.0/-77.0"],
  ["https://www.openstreetmap.org/#map=15/-12.0464/-77.0428"],
  ["https://waze.com/ul?ll=-12.0464,-77.0428&navigate=yes"],
  ["-12,0464, -77,0428"],
  ["-12,0464,-77,0428"],
  ["-12,0464; -77,0428"],
  ["-12,0464 -77,0428"],
])("%s points at Lima", (text) => {
  expect(readMapLink(text)).toEqual(LIMA);
});

test("a Google place pin wins over the centre of the map", () => {
  expect(
    readMapLink(
      "https://www.google.com/maps/place/Plaza/@-12.05,-77.04,17z/data=!3m1!4b1!4m6!3m5!3d-12.0464!4d-77.0428",
    ),
  ).toEqual(LIMA);
});

test("short links, half-typed pairs and other text are told apart", () => {
  expect(readMapLink("https://maps.app.goo.gl/AbCdEf123")).toEqual({ status: "short_link" });
  expect(readMapLink("https://goo.gl/maps/xyz")).toEqual({ status: "short_link" });
  expect(readMapLink("-12.04")).toEqual({ status: "partial" });
  expect(readMapLink("Av. Larco 123, Miraflores")).toEqual({ status: "none" });
  expect(readMapLink("https://www.google.com/maps/place/Lima")).toEqual({ status: "none" });
  expect(readMapLink("95, 10")).toEqual({ status: "out_of_range" });
  expect(readMapLink("-12.05, 200")).toEqual({ status: "out_of_range" });
});

test.each([
  [`12°02'47"S 77°02'34"W`, "-12.046389", "-77.042778"],
  [`12°02'47.0"S, 77°02'34.1"O`, "-12.046389", "-77.042806"],
  [`77°02'34"W 12°02'47"S`, "-12.046389", "-77.042778"],
  ["40°26′46″N 79°58′56″W", "40.446111", "-79.982222"],
])("degrees, minutes and seconds %s are read", (text, latitude, longitude) => {
  expect(readMapLink(text)).toEqual({ status: "found", latitude, longitude });
});

test("two latitudes or a comma pair that splits two ways are not guessed", () => {
  expect(readMapLink(`12°02'47"S 77°02'34"N`).status).toBe("none");
  expect(readMapLink("-12,0464,-77").status).toBe("partial");
  expect(readMapLink("-12,04").status).toBe("partial");
});

test.each([
  ["0,0", "0", "0"],
  ["90,180", "90", "180"],
  ["-90,-180", "-90", "-180"],
  ["10,20", "10", "20"],
  ["0, 0", "0", "0"],
])("the whole-degree pair %s is a place", (text, latitude, longitude) => {
  expect(readMapLink(text)).toEqual({ status: "found", latitude, longitude });
});
