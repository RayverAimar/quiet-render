import { defineCodec } from "../core/codec";
import { type Issue, issue, type Warning, warning } from "../core/codes";

export interface GeoInput {
  latitude: number;
  longitude: number;
  /** Meters above the WGS 84 ellipsoid. */
  altitude?: number;
  /** Radius in meters (RFC 5870 "u" parameter). */
  uncertainty?: number;
}

// Seven decimals is about 1 cm; more only adds bytes. toFixed also avoids exponent notation,
// which RFC 5870 does not allow.
function formatNumber(value: number): string {
  const fixed = value.toFixed(7).replace(/\.?0+$/, "");
  return fixed === "-0" ? "0" : fixed;
}

function checkRange(field: string, value: number, min: number, max: number, issues: Issue[]) {
  if (!Number.isFinite(value)) issues.push(issue(field, "not_a_number"));
  else if (value < min || value > max) issues.push(issue(field, "out_of_range", { min, max }));
}

function compile(input: GeoInput) {
  const issues: Issue[] = [];
  const warnings: Warning[] = [];
  checkRange("latitude", input.latitude, -90, 90, issues);
  checkRange("longitude", input.longitude, -180, 180, issues);
  if (input.altitude !== undefined) {
    checkRange("altitude", input.altitude, -11_000, 100_000, issues);
  }
  if (input.uncertainty !== undefined) {
    checkRange("uncertainty", input.uncertainty, 0, 40_075_000, issues);
  }

  let longitude = input.longitude;
  // RFC 5870 3.4.2: at the poles longitude is meaningless and producers should use 0.
  if (Math.abs(input.latitude) === 90 && longitude !== 0) {
    longitude = 0;
    warnings.push(warning("longitude", "geo.pole_longitude_ignored"));
  }
  if (input.latitude === 0 && input.longitude === 0) {
    warnings.push(warning("latitude", "geo.null_island"));
  }

  let payload = `geo:${formatNumber(input.latitude)},${formatNumber(longitude)}`;
  if (input.altitude !== undefined) payload += `,${formatNumber(input.altitude)}`;
  if (input.uncertainty !== undefined) payload += `;u=${formatNumber(input.uncertainty)}`;
  return { payload, issues, warnings };
}

const NUMBER = String.raw`[-+]?\d+(?:\.\d+)?`;
const GEO = new RegExp(
  String.raw`^geo:(${NUMBER})\s*,\s*(${NUMBER})(?:\s*,\s*(${NUMBER}))?((?:;[^;?]*)*)(?:\?.*)?$`,
  "is",
);

function parse(payload: string): GeoInput | null {
  const match = GEO.exec(payload.trim());
  if (!match) return null;
  const result: GeoInput = { latitude: Number(match[1]), longitude: Number(match[2]) };
  if (match[3] !== undefined) result.altitude = Number(match[3]);
  for (const param of (match[4] ?? "").split(";").slice(1)) {
    const [key = "", value = ""] = param.split("=");
    if (key.toLowerCase() === "crs" && value.toLowerCase() !== "wgs84") return null;
    if (key.toLowerCase() === "u" && Number.isFinite(Number(value))) {
      result.uncertainty = Number(value);
    }
  }
  if (Math.abs(result.latitude) > 90 || Math.abs(result.longitude) > 180) return null;
  return result;
}

export const geo = defineCodec("geo", compile, parse);
