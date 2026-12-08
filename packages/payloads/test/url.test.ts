import { describe, expect, it } from "vitest";
import {
  analyzeUrl,
  type Campaign,
  LONG_URL_LENGTH,
  NO_CAMPAIGN,
  registrableDomain,
  url,
  type WarningCode,
} from "../src";

const codes = (raw: string): WarningCode[] => analyzeUrl(raw).findings.map((f) => f.code);

describe("analyzeUrl normalization", () => {
  it("trims and adds https:// to a bare domain, with an info finding", () => {
    const result = analyzeUrl("  ejemplo.pe/menu?mesa=4  ");
    expect(result.normalized).toBe("https://ejemplo.pe/menu?mesa=4");
    expect(result.findings).toEqual([{ field: "url", code: "url.scheme_added", severity: "info" }]);
  });

  it("treats host:port as a bare host, not a scheme", () => {
    expect(analyzeUrl("ejemplo.pe:8080/a").normalized).toBe("https://ejemplo.pe:8080/a");
  });

  it("leaves a clean https URL untouched and without findings", () => {
    expect(analyzeUrl("https://www.ejemplo.pe/carta")).toEqual({
      normalized: "https://www.ejemplo.pe/carta",
      findings: [],
    });
  });

  it("reads a bare domain whose path has spaces and accepts localhost with a port", () => {
    expect(analyzeUrl("ejemplo.pe/mi carta").normalized).toBe("https://ejemplo.pe/mi carta");
    expect(url.build({ url: "ejemplo.pe/mi carta" }).payload).toBe("https://ejemplo.pe/mi%20carta");
    expect(analyzeUrl("localhost:3000/app").normalized).toBe("https://localhost:3000/app");
    expect(codes("localhost:3000")).toContain("url.local_host");
  });

  it.each(["", "hola mundo", "no es una url", "ejemplo"])("cannot parse %j", (raw) => {
    expect(analyzeUrl(raw).normalized).toBeNull();
    expect(codes(raw)).toContain("url.unparseable");
  });
});

describe("analyzeUrl rules", () => {
  it.each([
    ["javascript:alert(1)", "url.dangerous_scheme"],
    ["data:text/html,<script>alert(1)</script>", "url.dangerous_scheme"],
    ["file:///etc/passwd", "url.dangerous_scheme"],
    ["vbscript:msgbox(1)", "url.dangerous_scheme"],
    ["intent://scan/#Intent;scheme=zxing;end", "url.dangerous_scheme"],
    ["ftp://files.ejemplo.pe/a.zip", "url.non_web_scheme"],
    ["http://ejemplo.pe", "url.insecure_http"],
    ["https://www.viabcp.com@evil.example", "url.credentials"],
    ["https://user:pass@ejemplo.pe", "url.credentials"],
    ["https://8.8.8.8/login", "url.ip_host"],
    ["https://[2001:db8::1]/", "url.ip_host"],
    ["https://192.168.0.10/login", "url.local_host"],
    ["http://0x7f.1/", "url.local_host"],
    ["https://[::1]/", "url.local_host"],
    ["http://10.0.0.1", "url.local_host"],
    ["http://172.20.1.1/admin", "url.local_host"],
    ["https://[fd12:3456::1]/", "url.local_host"],
    ["https://impresora.local/", "url.local_host"],
    ["https://example", "url.local_host"],
    ["https://ejemplo.pe:8443/", "url.non_standard_port"],
    ["https://xn--espaa-rta.com", "url.idn_host"],
    ["https://bit.ly/3abc", "url.shortener"],
    ["https://acortar.link/xyz", "url.shortener"],
    ["https://premios.xyz", "url.suspicious_tld"],
    ["https://factura.zip", "url.suspicious_tld"],
    [`https://ejemplo.pe/${"a".repeat(260)}`, "url.long"],
    ["https://ejem​plo.pe", "url.invisible_characters"],
    ["https://ejemplo.pe/‮gnp.exe", "url.bidi_control"],
  ] as const)("%s → %s", (raw, code) => {
    expect(codes(raw)).toContain(code);
  });

  it("assigns the catalog severity", () => {
    const finding = analyzeUrl("http://ejemplo.pe").findings[0];
    expect(finding).toEqual({ field: "url", code: "url.insecure_http", severity: "warn" });
  });

  it("a router login on a LAN address is a caution, not a public IP finding", () => {
    const findings = analyzeUrl("http://192.168.0.1/login").findings;
    expect(findings.map((f) => f.code)).toEqual(["url.insecure_http", "url.local_host"]);
    expect(findings[1]).toMatchObject({ severity: "warn", params: { host: "192.168.0.1" } });
  });

  it("a known shortener is a caution", () => {
    expect(analyzeUrl("https://bit.ly/abc").findings).toEqual([
      { field: "url", code: "url.shortener", severity: "warn" },
    ]);
  });

  it("only web links without a dot count as local", () => {
    expect(codes("otpauth://totp/Casa?secret=ABC")).not.toContain("url.local_host");
    expect(codes("172.32.0.1")).toContain("url.ip_host");
  });

  it("still checks a domain that starts like a private address", () => {
    expect(codes("https://10.paypa1.com/")).toContain("url.brand_lookalike");
    expect(codes("https://10.paypa1.com/")).not.toContain("url.local_host");
  });

  it("does not analyze hosts of dangerous schemes", () => {
    expect(codes("javascript:alert(1)")).toEqual(["url.dangerous_scheme"]);
  });
});

describe("analyzeUrl Unicode hosts", () => {
  it("flags Latin mixed with Cyrillic in one label", () => {
    const findings = analyzeUrl("https://pаypal.com").findings;
    expect(findings.map((f) => f.code)).toEqual(
      expect.arrayContaining(["url.idn_host", "url.mixed_script", "url.brand_lookalike"]),
    );
    expect(findings.find((f) => f.code === "url.idn_host")?.params).toEqual({
      host: "pаypal.com",
    });
  });

  it("flags Latin mixed with Greek", () => {
    expect(codes("https://gοogle.com")).toContain("url.mixed_script");
  });

  it("flags a whole-script Cyrillic label that reads as Latin", () => {
    const findings = analyzeUrl("https://урс.com").findings;
    expect(findings.find((f) => f.code === "url.confusable_host")?.params).toEqual({
      label: "урс",
      looksLike: "ypc",
    });
  });

  it("accepts a single-script Spanish IDN apart from the IDN notice", () => {
    expect(codes("https://españa.com")).toEqual(["url.idn_host"]);
  });

  it("accepts Japanese mixed with Latin", () => {
    expect(codes("https://example東京.jp")).not.toContain("url.mixed_script");
  });

  it("accepts a real Cyrillic word that does not imitate Latin", () => {
    expect(codes("https://пример.рф")).toEqual(["url.idn_host"]);
  });
});

describe("analyzeUrl brand lookalikes", () => {
  it.each([
    "https://viabcp.com",
    "https://www.viabcp.com/login",
    "https://bcp.com.pe",
    "https://interbank.pe",
    "https://www.bbva.pe",
    "https://www.scotiabank.com.pe",
    "https://www.yape.com.pe",
    "https://plin.pe",
    "https://www.sunat.gob.pe",
    "https://accounts.google.com",
    "https://bcpcontigo.com",
    "https://tienda-plinko.pe",
    "https://pineapple.com",
  ])("does not flag %s", (raw) => {
    expect(codes(raw)).not.toContain("url.brand_lookalike");
    expect(codes(raw)).not.toContain("url.brand_unofficial_domain");
  });

  it.each([
    ["https://viabcp-seguridad.com", "BCP"],
    ["https://bcp.verificacion-cuenta.com", "BCP"],
    ["https://viabcp.com.pe.login-seguro.net", "BCP"],
    ["https://interbamk.pe", "Interbank"],
    ["https://lnterbank.com", "Interbank"],
    ["https://interbank-pe.online", "Interbank"],
    ["https://scotlabank.com.pe", "Scotiabank"],
    ["https://scotiabankperu.com", "Scotiabank"],
    ["https://bbva-pe.com", "BBVA"],
    ["https://yape-premios.com", "Yape"],
    ["https://y4pe.com", "Yape"],
    ["https://p1in.pe", "Plin"],
    ["https://paypa1.com", "PayPal"],
    ["https://goggle.com", "Google"],
    ["https://rnercadolibre.com.pe", "Mercado Libre"],
  ])("%s imitates %s", (raw, brand) => {
    const finding = analyzeUrl(raw).findings.find((f) => f.code === "url.brand_lookalike");
    expect(finding).toMatchObject({ severity: "danger", params: { brand } });
  });

  it.each([
    ["https://yape.com", "Yape"],
    ["https://bcp.xyz", "BCP"],
  ])("%s uses the %s name on an unofficial domain", (raw, brand) => {
    expect(analyzeUrl(raw).findings).toContainEqual({
      field: "url",
      code: "url.brand_unofficial_domain",
      severity: "warn",
      params: { brand },
    });
  });
});

describe("analyzeUrl host cache", () => {
  it("gives every URL on a repeated host the same findings, each its own copy", () => {
    const first = analyzeUrl("http://lnterbank-pe.xyz/a").findings;
    const second = analyzeUrl("http://lnterbank-pe.xyz/b").findings;
    expect(second).toEqual(first);
    expect(second.map((f) => f.code)).toEqual(
      expect.arrayContaining(["url.suspicious_tld", "url.brand_lookalike"]),
    );
    (first[first.length - 1] as { params?: unknown }).params = { brand: "changed" };
    expect(analyzeUrl("http://lnterbank-pe.xyz/c").findings).toEqual(second);
  });

  it("still judges each host on its own", () => {
    expect(codes("https://paypa1.com")).toContain("url.brand_lookalike");
    expect(codes("https://paypal.com")).not.toContain("url.brand_lookalike");
  });
});

describe("registrableDomain", () => {
  it.each([
    ["www.viabcp.com", "viabcp.com"],
    ["a.b.bcp.com.pe", "bcp.com.pe"],
    ["usuario.github.io", "usuario.github.io"],
    ["ejemplo.pe", "ejemplo.pe"],
  ])("%s → %s", (host, expected) => {
    expect(registrableDomain(host)).toBe(expected);
  });
});

describe("url codec", () => {
  it("builds the normalized URL with warnings", () => {
    expect(url.build({ url: "ejemplo.pe/carta" })).toEqual({
      payload: "https://ejemplo.pe/carta",
      warnings: [{ field: "url", code: "url.scheme_added", severity: "info" }],
    });
  });

  it("percent-encodes spaces and non-ASCII", () => {
    const { payload, warnings } = url.build({ url: "https://ejemplo.pe/menú del día" });
    expect(payload).toBe("https://ejemplo.pe/men%C3%BA%20del%20d%C3%ADa");
    expect(warnings.map((w) => w.code)).toContain("url.reencoded");
  });

  it("shows IDN hosts as punycode in the payload", () => {
    expect(url.build({ url: "https://pаypal.com" }).payload).toBe("https://xn--pypal-4ve.com/");
  });

  it.each([
    [{ url: "" }, [{ field: "url", code: "required" }]],
    [{ url: "no es url" }, [{ field: "url", code: "url.invalid" }]],
    [{ url: "javascript:alert(1)" }, [{ field: "url", code: "url.dangerous_scheme" }]],
    [
      { url: "https://ejemplo.pe/‮txt.exe" },
      [{ field: "url", code: "text.bidi_control", params: { codePoint: "U+202E" } }],
    ],
  ])("validates %j", (input, issues) => {
    expect(url.validate(input)).toEqual(issues);
  });

  it("allows non-web schemes with a warning", () => {
    expect(url.build({ url: "spotify:track:abc" }).warnings.map((w) => w.code)).toEqual([
      "url.non_web_scheme",
    ]);
  });

  it("parses absolute URLs only", () => {
    expect(url.parse(" https://ejemplo.pe/a ")).toEqual({ url: "https://ejemplo.pe/a" });
    expect(url.parse("ejemplo.pe")).toBeNull();
    expect(url.parse("mailto:a@b.pe")).toBeNull();
  });
});

describe("url codec campaign", () => {
  const FULL = { source: "flyer", medium: "qr", campaign: "verano 26", term: "", content: "" };
  const tagged = (link: string, campaign: Campaign) => url.build({ url: link, campaign }).payload;

  it("adds the filled parameters, values encoded", () => {
    expect(tagged("https://example.com/menu", FULL)).toBe(
      "https://example.com/menu?utm_source=flyer&utm_medium=qr&utm_campaign=verano%2026",
    );
    expect(tagged("example.com", { ...FULL, term: "cafe", content: "a" })).toBe(
      "https://example.com?utm_source=flyer&utm_medium=qr&utm_campaign=verano%2026&utm_term=cafe&utm_content=a",
    );
  });

  it("keeps existing parameters and the fragment in place", () => {
    expect(tagged("https://example.com/a?mesa=3#top", { ...NO_CAMPAIGN, source: "qr" })).toBe(
      "https://example.com/a?mesa=3&utm_source=qr#top",
    );
  });

  it("does not add a utm parameter the link already has, whatever its case", () => {
    expect(tagged("https://example.com/?UTM_Source=mail", FULL)).toBe(
      "https://example.com/?UTM_Source=mail&utm_medium=qr&utm_campaign=verano%2026",
    );
    expect(tagged("https://example.com/?utm_source=a&utm_medium=b&utm_campaign=c", FULL)).toBe(
      "https://example.com/?utm_source=a&utm_medium=b&utm_campaign=c",
    );
  });

  it("changes as little as possible when nothing is filled or the link is not a web page", () => {
    expect(tagged("https://example.com/", NO_CAMPAIGN)).toBe("https://example.com/");
    expect(tagged("https://example.com/?", { ...NO_CAMPAIGN, source: "x" })).toBe(
      "https://example.com/?utm_source=x",
    );
    expect(tagged("ftp://example.com/a", FULL)).toBe("ftp://example.com/a");
  });

  it("judges the link it encodes, parameters included", () => {
    const link = `https://example.com/${"a".repeat(LONG_URL_LENGTH - 40)}`;
    expect(url.build({ url: link }).warnings.map((w) => w.code)).not.toContain("url.long");
    const { warnings } = url.build({ url: link, campaign: FULL });
    expect(warnings).toContainEqual(expect.objectContaining({ code: "url.long" }));
    expect(url.build({ url: "example.com", campaign: FULL }).warnings.map((w) => w.code)).toEqual([
      "url.scheme_added",
    ]);
  });
});
