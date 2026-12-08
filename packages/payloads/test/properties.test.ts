import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  type ContentCodec,
  checkText,
  crc16CcittFalse,
  detectContentType,
  detectPaymentPayload,
  type EventInput,
  email,
  event,
  geo,
  phone,
  sms,
  text,
  url,
  type VCardInput,
  vcard,
  type WifiInput,
  whatsapp,
  wifi,
} from "../src";

const isClean = (value: string, multiline: boolean) => {
  const { issues, warnings } = checkText("f", value, multiline);
  return issues.length === 0 && warnings.length === 0;
};

const lineText = (maxLength = 40) =>
  fc
    .string({ unit: "grapheme", minLength: 1, maxLength })
    .filter((s) => isClean(s, false) && s.trim() === s && s !== "");

// "\r" is excluded because vCard, iCalendar and mailto bodies normalize line breaks.
const blockText = (maxLength = 80) =>
  fc
    .string({ unit: "grapheme", minLength: 1, maxLength })
    .filter((s) => isClean(s, true) && !s.includes("\r") && s.trim() === s && s !== "");

const printable = fc.constantFrom(
  ...Array.from({ length: 95 }, (_, i) => String.fromCharCode(0x20 + i)),
);

const mobile = fc.integer({ min: 900_000_000, max: 999_999_999 }).map((n) => `+51${n}`);

function roundTrips<I>(
  codec: ContentCodec<string, I>,
  arbitrary: fc.Arbitrary<I>,
  expected = (i: I) => i,
) {
  fc.assert(
    fc.property(arbitrary, (input) => {
      const { payload } = codec.build(input);
      expect(codec.parse(payload)).toEqual(expected(input));
      expect(detectContentType(payload).type).toBe(codec.type);
    }),
  );
}

describe("build → parse round trips", () => {
  it("text", () => {
    fc.assert(
      fc.property(fc.string({ unit: "grapheme", minLength: 1 }), (value) => {
        fc.pre(text.validate({ text: value }).length === 0);
        expect(text.parse(text.build({ text: value }).payload)).toEqual({ text: value });
      }),
    );
  });

  it("url", () => {
    fc.assert(
      fc.property(fc.webUrl({ withQueryParameters: true, withFragments: true }), (value) => {
        fc.pre(url.validate({ url: value }).length === 0);
        const { payload } = url.build({ url: value });
        expect(url.parse(payload)).toEqual({ url: payload });
        expect(url.build({ url: payload }).payload).toBe(payload);
      }),
    );
  });

  it("wifi", () => {
    const ssid = lineText(32).filter((s) => new TextEncoder().encode(s).length <= 32);
    const wpa = fc
      .string({ unit: printable, minLength: 8, maxLength: 63 })
      .filter((p) => p.trim() === p);
    roundTrips(
      wifi,
      fc.oneof(
        fc.record({
          ssid,
          security: fc.constantFrom("WPA" as const, "WPA2" as const, "WPA3" as const),
          password: wpa,
          hidden: fc.constant(true),
        }),
        fc.record({ ssid, security: fc.constant("nopass" as const) }),
      ),
      (input): WifiInput => ({
        ...input,
        security: input.security === "nopass" ? "nopass" : "WPA",
      }),
    );
  });

  it("whatsapp", () => {
    roundTrips(whatsapp, fc.record({ phone: mobile, text: blockText() }));
  });

  it("phone", () => {
    roundTrips(phone, fc.record({ number: mobile }));
  });

  it("sms", () => {
    roundTrips(sms, fc.record({ number: mobile, message: blockText() }));
  });

  it("email", () => {
    roundTrips(
      email,
      fc
        .record({
          to: fc.emailAddress(),
          cc: fc.array(fc.emailAddress(), { minLength: 1, maxLength: 2 }),
          subject: lineText(),
          body: blockText(),
        })
        .filter((input) => email.validate(input).length === 0),
    );
  });

  it("geo", () => {
    const scaled = (max: number) =>
      fc.integer({ min: -max * 1e7, max: max * 1e7 }).map((n) => n / 1e7);
    roundTrips(
      geo,
      fc
        .record({ latitude: scaled(89), longitude: scaled(180), altitude: scaled(8000) })
        .filter((g) => g.latitude !== 0 || g.longitude !== 0),
      (g) => ({
        ...g,
        latitude: g.latitude + 0,
        longitude: g.longitude + 0,
        altitude: (g.altitude ?? 0) + 0,
      }),
    );
  });

  it("vcard", () => {
    roundTrips(
      vcard,
      fc.record(
        {
          firstName: lineText(),
          lastName: lineText(),
          organization: lineText(),
          title: lineText(),
          note: blockText(200),
          phones: fc.array(
            fc.record({ number: mobile, type: fc.constantFrom("cell" as const, "home" as const) }),
            {
              minLength: 1,
              maxLength: 2,
            },
          ),
        },
        { requiredKeys: ["firstName"] },
      ) as fc.Arbitrary<VCardInput>,
    );
  });

  it("event", () => {
    const day = fc
      .integer({ min: Date.UTC(1990, 0, 1) / 864e5, max: Date.UTC(2090, 0, 1) / 864e5 })
      .map((d) => new Date(d * 864e5).toISOString().slice(0, 10));
    const time = fc
      .tuple(fc.integer({ min: 0, max: 23 }), fc.integer({ min: 0, max: 59 }))
      .map(([h, m]) => `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`);
    const timed = fc.record({
      title: lineText(),
      start: fc.record({ date: day, time }),
      description: blockText(),
      location: lineText(),
      uid: fc.constant("u@example.com"),
    });
    const allDay = fc.record({
      title: lineText(),
      start: fc.record({ date: day }),
      allDay: fc.constant(true as const),
      uid: fc.constant("u@example.com"),
    });
    roundTrips(event, fc.oneof(timed, allDay) as fc.Arbitrary<EventInput>);
  });
});

describe("payment detection properties", () => {
  const tlv = (id: string, value: string) =>
    `${id}${String(value.length).padStart(2, "0")}${value}`;
  const merchant = fc
    .record({
      account: fc.string({ unit: printable, minLength: 1, maxLength: 30 }),
      name: fc.string({ unit: printable, minLength: 1, maxLength: 25 }),
      city: fc.string({ unit: printable, minLength: 1, maxLength: 15 }),
      dynamic: fc.boolean(),
    })
    .map(({ account, name, city, dynamic }) => {
      const head = [
        tlv("00", "01"),
        tlv("01", dynamic ? "12" : "11"),
        tlv("26", tlv("00", account)),
        tlv("52", "5999"),
        tlv("53", "604"),
        tlv("58", "PE"),
        tlv("59", name),
        tlv("60", city),
      ].join("");
      const crc = crc16CcittFalse(`${head}6304`).toString(16).toUpperCase().padStart(4, "0");
      return `${head}6304${crc}`;
    });

  it("detects every well-formed merchant payload with high confidence", () => {
    fc.assert(
      fc.property(merchant, (payload) => {
        expect(detectPaymentPayload(payload).confidence).toBe("high");
        expect(detectContentType(payload).type).toBe("payment");
        expect(text.validate({ text: payload })).toContainEqual({
          field: "payload",
          code: "payment_payload_refused",
        });
      }),
    );
  });

  it("still flags payloads with any single-character change", () => {
    fc.assert(
      fc.property(merchant, fc.nat(), printable, (payload, at, ch) => {
        const index = 6 + (at % (payload.length - 6));
        // The CRC is hex, so a case-only change there is not a change.
        fc.pre(payload[index]?.toUpperCase() !== ch.toUpperCase() || index < payload.length - 4);
        fc.pre(payload[index] !== ch);
        const mutated = payload.slice(0, index) + ch + payload.slice(index + 1);
        const detection = detectPaymentPayload(mutated);
        expect(detection.isPayment).toBe(true);
        expect(detection.reason).not.toBe("emv_mpm_valid_crc");
      }),
    );
  });
});
