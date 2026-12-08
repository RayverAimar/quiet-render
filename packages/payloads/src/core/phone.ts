import { type Issue, issue, type Warning, warning } from "./codes";

interface CountryPlan {
  readonly callingCode: string;
  readonly trunkPrefix?: string;
  readonly nationalLengths: readonly number[];
  /** National numbers that reach a mobile line, where a country tells them apart. */
  readonly mobile?: RegExp;
  /** A national number written the way people there write one. */
  readonly example: string;
}

// Small on purpose: only the countries the app offers as a default. Unknown countries still work
// when the user types the number with "+".
export const COUNTRY_PLANS = {
  PE: {
    callingCode: "51",
    trunkPrefix: "0",
    nationalLengths: [8, 9],
    mobile: /^9\d{8}$/,
    example: "987 654 321",
  },
  AR: {
    callingCode: "54",
    trunkPrefix: "0",
    nationalLengths: [10, 11],
    mobile: /^9\d{10}$/,
    example: "11 2345-6789",
  },
  BO: {
    callingCode: "591",
    trunkPrefix: "0",
    nationalLengths: [8],
    mobile: /^[67]\d{7}$/,
    example: "71234567",
  },
  BR: {
    callingCode: "55",
    trunkPrefix: "0",
    nationalLengths: [10, 11],
    mobile: /^\d{2}9\d{8}$/,
    example: "(11) 91234-5678",
  },
  CL: { callingCode: "56", nationalLengths: [9], mobile: /^9\d{8}$/, example: "9 6123 4567" },
  CO: { callingCode: "57", nationalLengths: [10], mobile: /^3\d{9}$/, example: "321 1234567" },
  EC: {
    callingCode: "593",
    trunkPrefix: "0",
    nationalLengths: [8, 9],
    mobile: /^9\d{8}$/,
    example: "099 123 4567",
  },
  MX: { callingCode: "52", nationalLengths: [10], example: "55 1234 5678" },
  PY: {
    callingCode: "595",
    trunkPrefix: "0",
    nationalLengths: [9],
    mobile: /^9\d{8}$/,
    example: "0981 123456",
  },
  UY: {
    callingCode: "598",
    trunkPrefix: "0",
    nationalLengths: [8],
    mobile: /^9\d{7}$/,
    example: "094 123 456",
  },
  VE: {
    callingCode: "58",
    trunkPrefix: "0",
    nationalLengths: [10],
    mobile: /^4\d{9}$/,
    example: "0412-1234567",
  },
  US: { callingCode: "1", trunkPrefix: "1", nationalLengths: [10], example: "(201) 555-0123" },
  CA: { callingCode: "1", trunkPrefix: "1", nationalLengths: [10], example: "(506) 234-5678" },
  ES: { callingCode: "34", nationalLengths: [9], mobile: /^[67]\d{8}$/, example: "612 34 56 78" },
  GB: {
    callingCode: "44",
    trunkPrefix: "0",
    nationalLengths: [10],
    mobile: /^7\d{9}$/,
    example: "07400 123456",
  },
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

/** `+51 (0) 987…`: the trunk 0 people keep out of habit after the country code. */
function withoutTrunk(digits: string): string {
  const plan = planForE164(digits);
  if (!plan?.trunkPrefix) return digits;
  const national = digits.slice(plan.callingCode.length);
  const rest = national.slice(plan.trunkPrefix.length);
  return national.startsWith(plan.trunkPrefix) && plan.nationalLengths.includes(rest.length)
    ? plan.callingCode + rest
    : digits;
}

/** Whether an E.164 number reaches a mobile line; `undefined` where the plan can't tell. */
export function isMobileNumber(e164: string): boolean | undefined {
  const digits = e164.replace(/\D/g, "");
  const plan = planForE164(digits);
  return plan?.mobile?.test(digits.slice(plan.callingCode.length));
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
  if (!/^\+?[\d\s().\-/\u2010-\u2015]+$/.test(value)) {
    return { ok: false, digits: "", issue: issue(field, "phone.invalid_characters") };
  }
  const digits = value.replace(/\D/g, "");
  if (value.startsWith("+")) return finish(field, withoutTrunk(digits), []);
  if (digits.startsWith("00")) return finish(field, withoutTrunk(digits.slice(2)), []);

  if (defaultCountry === undefined) {
    return { ok: false, digits, issue: issue(field, "phone.country_code_required") };
  }
  const plan = PLANS[defaultCountry.toUpperCase()];
  if (!plan) return { ok: false, digits, issue: issue(field, "phone.unknown_country") };

  const { callingCode, trunkPrefix = "", nationalLengths } = plan;
  const valid = (national: string) => nationalLengths.includes(national.length);
  const dropTrunk = (national: string) =>
    trunkPrefix && national.startsWith(trunkPrefix) && valid(national.slice(trunkPrefix.length))
      ? national.slice(trunkPrefix.length)
      : national;
  const national = dropTrunk(digits);
  // "51987654321", "51 0987654321" or "051 987654321" typed in Peru are already international.
  if (!valid(national)) {
    for (const prefix of [callingCode, trunkPrefix + callingCode]) {
      const rest = dropTrunk(digits.slice(prefix.length));
      if (digits.startsWith(prefix) && valid(rest)) return finish(field, callingCode + rest, []);
    }
  }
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
