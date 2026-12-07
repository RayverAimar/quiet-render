const DIRECTIVES: Readonly<Record<string, readonly string[]>> = {
  "default-src": ["'self'"],
  "script-src": ["'self'", "'wasm-unsafe-eval'"],
  "style-src": ["'self'"],
  "img-src": ["'self'", "data:", "blob:"],
  "font-src": ["'self'"],
  "connect-src": ["'self'"],
  "worker-src": ["'self'", "blob:"],
  "object-src": ["'none'"],
  "base-uri": ["'none'"],
  "form-action": ["'none'"],
  "frame-ancestors": ["'none'"],
};

// Browsers ignore these in a <meta> policy and log an error for each.
const HEADER_ONLY = new Set(["frame-ancestors"]);

function serialize(names: readonly string[]): string {
  return names.map((name) => `${name} ${(DIRECTIVES[name] ?? []).join(" ")}`).join("; ");
}

export const CSP_HEADER = serialize(Object.keys(DIRECTIVES));
export const CSP_META = serialize(Object.keys(DIRECTIVES).filter((name) => !HEADER_ONLY.has(name)));

export const SECURITY_HEADERS: Readonly<Record<string, string>> = {
  "Content-Security-Policy": CSP_HEADER,
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "Cross-Origin-Opener-Policy": "same-origin",
  "Permissions-Policy": "camera=(self), microphone=(), geolocation=(), payment=()",
};

/** Netlify and Cloudflare Pages `_headers` format. */
export function headersFile(): string {
  const lines = Object.entries(SECURITY_HEADERS).map(([name, value]) => `  ${name}: ${value}`);
  return `/*\n${lines.join("\n")}\n`;
}
