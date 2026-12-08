import { COUNTRY_PLANS, type CountryCode } from "@quiet-render/payloads";

export function phoneExample(country: string): string | undefined {
  return Object.hasOwn(COUNTRY_PLANS, country)
    ? COUNTRY_PLANS[country as CountryCode].example
    : undefined;
}
