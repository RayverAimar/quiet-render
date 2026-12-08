import { describe, expect, it } from "vitest";
import { type WifiInput, wifi, wifiPasswordSpan } from "../src";

const warningCodes = (input: WifiInput) => wifi.build(input).warnings.map((w) => w.code);

describe("wifi build", () => {
  it.each([
    [{ ssid: "Casa", security: "WPA", password: "secreto123" }, "WIFI:T:WPA;S:Casa;P:secreto123;;"],
    [
      { ssid: "Casa", security: "WPA2", password: "secreto123", hidden: true },
      "WIFI:T:WPA;S:Casa;P:secreto123;H:true;;",
    ],
    [
      { ssid: "Casa", security: "WPA3", password: "secreto123" },
      "WIFI:T:WPA;S:Casa;P:secreto123;;",
    ],
    [{ ssid: "Café Ñandú", security: "nopass" }, "WIFI:T:nopass;S:Café Ñandú;;"],
    [{ ssid: "Viejo", security: "WEP", password: "abcde" }, "WIFI:T:WEP;S:Viejo;P:abcde;;"],
    [
      { ssid: 'a;b,c:d\\e"f', security: "WPA", password: 'p;a,s:s\\"word' },
      'WIFI:T:WPA;S:a\\;b\\,c\\:d\\\\e\\"f;P:p\\;a\\,s\\:s\\\\\\"word;;',
    ],
    [
      { ssid: "Fiesta 🎉", security: "WPA", password: "contraseña🔑" },
      "WIFI:T:WPA;S:Fiesta 🎉;P:contraseña🔑;;",
    ],
  ] satisfies [WifiInput, string][])("%j", (input, payload) => {
    expect(wifi.build(input).payload).toBe(payload);
  });

  it("quotes an all-hex SSID only when asked", () => {
    expect(wifi.build({ ssid: "CAFE1234", security: "nopass" }).payload).toBe(
      "WIFI:T:nopass;S:CAFE1234;;",
    );
    const quoted = wifi.build({ ssid: "CAFE1234", security: "nopass", quoteHexSsid: true });
    expect(quoted.payload).toBe('WIFI:T:nopass;S:"CAFE1234";;');
  });

  it("does not call a short word hexadecimal", () => {
    const codes = (ssid: string) => warningCodes({ ssid, security: "nopass" });
    expect(codes("Cafe")).toEqual(["wifi.open_network"]);
    expect(codes("CAFE1234")).toEqual(["wifi.open_network"]);
  });

  it("does not call a WPA password hexadecimal unless it is a 64-digit key", () => {
    const codes = (password: string) =>
      warningCodes({ ssid: "Casa", security: "WPA2", password }).filter((c) => c.includes("hex"));
    expect(codes("deadbeef")).toEqual([]);
    expect(codes("a".repeat(64))).toEqual(["wifi.password_hex_key"]);
  });

  it("says how many hex digits a raw key has", () => {
    const { warnings } = wifi.build({ ssid: "x y", security: "WEP", password: "0123456789" });
    expect(warnings).toContainEqual(
      expect.objectContaining({ code: "wifi.password_hex_key", params: { digits: 10 } }),
    );
  });

  it("accepts a 64-digit hex WPA key and a hex WEP key as raw keys", () => {
    expect(warningCodes({ ssid: "x y", security: "WPA", password: "a".repeat(64) })).toContain(
      "wifi.password_hex_key",
    );
    expect(warningCodes({ ssid: "x y", security: "WEP", password: "0123456789" })).toEqual([
      "wifi.wep_insecure",
      "wifi.password_hex_key",
    ]);
  });

  it.each([
    [
      { ssid: "Casa", security: "nopass", password: "x" },
      ["wifi.open_network", "wifi.password_ignored"],
    ],
    [{ ssid: " Casa", security: "WPA", password: "secreto123" }, ["wifi.leading_trailing_space"]],
    [{ ssid: "Casa", security: "WPA", password: "contraseña" }, ["wifi.password_non_ascii"]],
    [{ ssid: "Ca​sa", security: "WPA", password: "secreto123" }, ["text.invisible_character"]],
  ] satisfies [WifiInput, string[]][])("warns for %j", (input, expected) => {
    expect(warningCodes(input)).toEqual(expected);
  });
});

describe("wifi validate", () => {
  it.each([
    [{ ssid: "", security: "nopass" }, [{ field: "ssid", code: "required" }]],
    [
      { ssid: "ñ".repeat(17), security: "nopass" },
      [{ field: "ssid", code: "too_long", params: { max: 32 } }],
    ],
    [{ ssid: "Casa", security: "WPA" }, [{ field: "password", code: "required" }]],
    [
      { ssid: "Casa", security: "WPA", password: "corta" },
      [{ field: "password", code: "wifi.wpa_password_length", params: { min: 8, max: 63 } }],
    ],
    [
      { ssid: "Casa", security: "WPA", password: "x".repeat(64) },
      [{ field: "password", code: "wifi.wpa_password_length", params: { min: 8, max: 63 } }],
    ],
    [
      { ssid: "Casa", security: "WEP", password: "abcdef" },
      [{ field: "password", code: "wifi.wep_key_length" }],
    ],
    [{ ssid: "Ca\nsa", security: "nopass" }, [{ field: "ssid", code: "text.newline_not_allowed" }]],
    [
      { ssid: "Casa‮", security: "nopass" },
      [{ field: "ssid", code: "text.bidi_control", params: { codePoint: "U+202E" } }],
    ],
  ] satisfies [WifiInput, unknown[]][])("%j", (input, issues) => {
    expect(wifi.validate(input)).toEqual(issues);
  });

  it("throws PayloadInputError with the issues", () => {
    expect(() => wifi.build({ ssid: "", security: "nopass" })).toThrowError(
      expect.objectContaining({
        name: "PayloadInputError",
        issues: [{ field: "ssid", code: "required" }],
      }),
    );
  });
});

describe("wifi parse", () => {
  it.each([
    ["WIFI:T:WPA;S:Casa;P:secreto123;;", { ssid: "Casa", security: "WPA", password: "secreto123" }],
    [
      "WIFI:S:Casa;T:WPA2;P:secreto123;H:TRUE;;",
      { ssid: "Casa", security: "WPA", password: "secreto123", hidden: true },
    ],
    [
      "wifi:T:SAE;S:Casa;P:secreto123;;",
      { ssid: "Casa", security: "WPA3", password: "secreto123" },
    ],
    ["WIFI:S:Abierta;;", { ssid: "Abierta", security: "nopass" }],
    ["WIFI:S:Abierta;T:;P:;;", { ssid: "Abierta", security: "nopass" }],
    ["WIFI:S:Casa;P:secreto123;;", { ssid: "Casa", security: "WPA", password: "secreto123" }],
    ['WIFI:T:nopass;S:"CAFE";;', { ssid: "CAFE", security: "nopass", quoteHexSsid: true }],
    [
      'WIFI:T:WPA;S:a\\;b\\,c\\:d\\\\e\\"f;P:x\\;yyyyyyy;;',
      { ssid: 'a;b,c:d\\e"f', security: "WPA", password: "x;yyyyyyy" },
    ],
  ] satisfies [string, WifiInput][])("%s", (payload, input) => {
    expect(wifi.parse(payload)).toEqual(input);
  });

  it.each([
    "WIFI:T:WPA;P:x;;",
    "WIFI:T:WPA2-EAP;S:Corp;E:PEAP;I:user;P:x;;",
    "WIFI:T:KERBEROS;S:x;;",
    "https://ejemplo.pe",
  ])("rejects %s", (payload) => {
    expect(wifi.parse(payload)).toBeNull();
  });
});

describe("wifiPasswordSpan", () => {
  it.each([
    ["WIFI:T:WPA;S:Casa;P:secreto123;;", "secreto123"],
    [String.raw`WIFI:S:Ca\;sa;p:se\;creto;T:WPA;;`, String.raw`se\;creto`],
    ["wifi:P:primera;S:x;P:segunda;;", "primera"],
  ])("finds the password in %s", (payload, raw) => {
    const span = wifiPasswordSpan(payload);
    if (!span) throw new Error("no span");
    expect(payload.slice(span.at, span.at + span.length)).toBe(raw);
  });

  it("has none for an open network or other content", () => {
    expect(wifiPasswordSpan("WIFI:T:nopass;S:Cafe;;")).toBeUndefined();
    expect(wifiPasswordSpan("WIFI:T:WPA;S:Casa;P:;;")).toBeUndefined();
    expect(wifiPasswordSpan("Hola;P:secreto")).toBeUndefined();
  });
});
