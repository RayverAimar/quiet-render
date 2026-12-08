import {
  normalizePhoneNumber,
  type VCardInput,
  type VCardPhoneType,
  vcard,
} from "@quiet-render/payloads";
import { content } from "../messages";
import { compileWith, DEFAULT_COUNTRY, defineContent } from "../spec";
import { phoneExample } from "./phoneExample";

const ADDRESS_PARTS = ["street", "locality", "region", "postalCode", "addressCountry"] as const;

function international(raw: string, country: string): string {
  const result = normalizePhoneNumber(raw, country);
  return result.ok ? result.e164 : raw;
}

export default defineContent({
  type: "vcard",
  label: content.keys.typeVcard,
  empty: {
    firstName: "",
    lastName: "",
    organization: "",
    title: "",
    country: DEFAULT_COUNTRY,
    mobile: "",
    workPhone: "",
    email: "",
    website: "",
    street: "",
    locality: "",
    region: "",
    postalCode: "",
    addressCountry: "",
    note: "",
  },
  name: (draft) => `${draft.firstName} ${draft.lastName}`.trim() || draft.organization,
  moreLabel: content.keys.vcardMore,
  fields: [
    {
      key: "firstName",
      kind: "text",
      label: content.keys.vcardFirstName,
      half: true,
      either: content.keys.vcardNameOrCompany,
      autoComplete: "off",
    },
    {
      key: "lastName",
      kind: "text",
      label: content.keys.vcardLastName,
      half: true,
      optional: true,
      autoComplete: "off",
    },
    {
      key: "organization",
      kind: "text",
      label: content.keys.vcardOrganization,
      half: true,
      either: content.keys.vcardNameOrCompany,
    },
    { key: "title", kind: "text", label: content.keys.vcardTitle, half: true, optional: true },
    { key: "country", kind: "country", label: content.keys.country, half: true },
    {
      key: "mobile",
      kind: "tel",
      label: content.keys.vcardMobile,
      placeholder: content.keys.phonePlaceholder,
      example: (draft) => phoneExample(draft.country),
      half: true,
      optional: true,
    },
    {
      key: "email",
      kind: "email",
      label: content.keys.vcardEmail,
      placeholder: content.keys.emailPlaceholder,
      optional: true,
    },
    {
      key: "workPhone",
      kind: "tel",
      label: content.keys.vcardWorkPhone,
      optional: true,
      more: true,
    },
    {
      key: "website",
      kind: "url",
      label: content.keys.vcardWebsite,
      placeholder: content.keys.urlPlaceholder,
      optional: true,
      more: true,
    },
    { key: "street", kind: "text", label: content.keys.vcardStreet, optional: true, more: true },
    {
      key: "locality",
      kind: "text",
      label: content.keys.vcardLocality,
      half: true,
      optional: true,
      more: true,
    },
    {
      key: "region",
      kind: "text",
      label: content.keys.vcardRegion,
      half: true,
      optional: true,
      more: true,
    },
    {
      key: "postalCode",
      kind: "text",
      label: content.keys.vcardPostalCode,
      half: true,
      optional: true,
      more: true,
    },
    {
      key: "addressCountry",
      kind: "text",
      label: content.keys.vcardCountry,
      half: true,
      optional: true,
      more: true,
    },
    { key: "note", kind: "area", label: content.keys.vcardNote, optional: true, more: true },
  ],
  compile(draft) {
    const phones = (
      [
        ["mobile", "cell"],
        ["workPhone", "work"],
      ] as const satisfies readonly (readonly [string, VCardPhoneType])[]
    ).filter(([key]) => draft[key].trim() !== "");
    const hasAddress = ADDRESS_PARTS.some((part) => draft[part].trim() !== "");
    const input: VCardInput = {
      firstName: draft.firstName,
      lastName: draft.lastName,
      organization: draft.organization,
      title: draft.title,
      phones: phones.map(([key, type]) => ({
        number: international(draft[key], draft.country),
        type,
      })),
      ...(draft.email.trim() !== "" && { emails: [{ address: draft.email }] }),
      ...(draft.website.trim() !== "" && { urls: [draft.website] }),
      ...(hasAddress && {
        addresses: [
          {
            street: draft.street,
            locality: draft.locality,
            region: draft.region,
            postalCode: draft.postalCode,
            country: draft.addressCountry,
          },
        ],
      }),
      note: draft.note,
    };
    return compileWith(vcard, input, (field) => {
      const [group, index, part] = field.split(".");
      if (group === "phones") return phones[Number(index)]?.[0] ?? field;
      if (group === "emails") return "email";
      if (group === "urls") return "website";
      if (group === "addresses") return part === "country" ? "addressCountry" : (part ?? field);
      return field;
    });
  },
});
