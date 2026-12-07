import { type Issue, issue, type Warning, warning } from "./codes";

interface CountryPlan {
  readonly callingCode: string;
  readonly trunkPrefix?: string;
  readonly nationalLengths: readonly number[];
}

// Small on purpose: only the countries the app offers as a default. Unknown countries still work
// when the user types the number with "+".
export const COUNTRY_PLANS = {
  PE: { callingCode: "51", trunkPrefix: "0", nationalLengths: [8, 9] },
  AR: { callingCode: "54", trunkPrefix: "0", nationalLengths: [10, 11] },
  BO: { callingCode: "591", trunkPrefix: "0", nationalLengths: [8] },
  BR: { callingCode: "55", trunkPrefix: "0", nationalLengths: [10, 11] },
  CL: { callingCode: "56", nationalLengths: [9] },
  CO: { callingCode: "57", nationalLengths: [10] },
  EC: { callingCode: "593", trunkPrefix: "0", nationalLengths: [8, 9] },
  MX: { callingCode: "52", nationalLengths: [10] },
  PY: { callingCode: "595", trunkPrefix: "0", nationalLengths: [9] },
  UY: { callingCode: "598", trunkPrefix: "0", nationalLengths: [8] },
  VE: { callingCode: "58", trunkPrefix: "0", nationalLengths: [10] },
  US: { callingCode: "1", trunkPrefix: "1", nationalLengths: [10] },
  CA: { callingCode: "1", trunkPrefix: "1", nationalLengths: [10] },
  ES: { callingCode: "34", nationalLengths: [9] },
  GB: { callingCode: "44", trunkPrefix: "0", nationalLengths: [10] },
} as const satisfies Record<string, CountryPlan>;

export type CountryCode = keyof typeof COUNTRY_PLANS;

const PLANS: Readonly<Record<string, CountryPlan>> = COUNTRY_PLANS;

export type PhoneNormalization =
  | { readonly ok: true; readonly e164: string; readonly warnings: Warning[] }
  | { readonly ok: false; readonly digits: string; readonly issue: Issue };

function planForE164(digits: string): CountryPlan | undefined {
  for (const length of [3, 2, 1]) {
    const plan = Object.values(PLANS).find((p) => p.callingCode === digits.slice(0, length));
    if (plan) return plan;
  }
  return undefined;
}

function finish(field: string, digits: string, warnings: Warning[]): PhoneNormalization {
  if (digits.length < 7 || digits.length > 15 || digits.startsWith("0")) {
    return { ok: false, digits, issue: issue(field, "phone.invalid_length") };
  }
  const plan = planForE164(digits);
  if (plan && !plan.nationalLengths.includes(digits.length - plan.callingCode.length)) {
    warnings.push(warning(field, "phone.unusual_length"));
  }
  return { ok: true, e164: `+${digits}`, warnings };
}

export function normalizePhoneNumber(
  raw: string,
  defaultCountry?: string,
  field = "number",
): PhoneNormalization {
  const value = raw.trim();
  if (value === "") return { ok: false, digits: "", issue: issue(field, "required") };
  if (!/^\+?[\d\s().\-/]+$/.test(value)) {
    return { ok: false, digits: "", issue: issue(field, "phone.invalid_characters") };
  }
  const digits = value.replace(/\D/g, "");
  if (value.startsWith("+")) return finish(field, digits, []);
  if (digits.startsWith("00")) return finish(field, digits.slice(2), []);

  if (defaultCountry === undefined) {
    return { ok: false, digits, issue: issue(field, "phone.country_code_required") };
  }
  const plan = PLANS[defaultCountry.toUpperCase()];
  if (!plan) return { ok: false, digits, issue: issue(field, "phone.unknown_country") };

  const { callingCode, trunkPrefix, nationalLengths } = plan;
  // "51987654321" typed without "+" in Peru is already international.
  if (
    digits.startsWith(callingCode) &&
    !nationalLengths.includes(digits.length) &&
    nationalLengths.includes(digits.length - callingCode.length)
  ) {
    return finish(field, digits, []);
  }
  const national =
    trunkPrefix &&
    digits.startsWith(trunkPrefix) &&
    nationalLengths.includes(digits.length - trunkPrefix.length)
      ? digits.slice(trunkPrefix.length)
      : digits;
  return finish(field, callingCode + national, [
    warning(field, "phone.default_country_applied", { country: defaultCountry.toUpperCase() }),
  ]);
}

export interface ResolvedNumber {
  readonly number: string;
  readonly issues: Issue[];
  readonly warnings: Warning[];
}

// tel: and SMSTO: still work with a local number (the phone dials it in its own country), so a
// missing country code only warns there; wa.me needs the full international number.
export function resolveNumber(
  raw: string,
  defaultCountry: string | undefined,
  field: string,
  requireCountry: boolean,
): ResolvedNumber {
  const result = normalizePhoneNumber(raw, defaultCountry, field);
  if (result.ok) return { number: result.e164, issues: [], warnings: result.warnings };
  if (result.issue.code === "phone.country_code_required" && !requireCountry) {
    return {
      number: result.digits,
      issues: [],
      warnings: [warning(field, "phone.no_country_code")],
    };
  }
  return { number: result.digits, issues: [result.issue], warnings: [] };
}
