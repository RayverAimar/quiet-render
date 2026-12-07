import { type Design, parseDesign } from "@quiet-render/render";
import type { LogoImage } from "../../engine/protocol";
import { storedFields } from "../../lib/store";
import { buildContent, isBlank } from "../create/content/build";
import { CONTENT } from "../create/content/registry";
import { CONTENT_TYPES, type ContentType, type Draft } from "../create/content/spec";
import { restoreContent, storableContent } from "../create/content/state";

export interface SharedContent {
  readonly type: ContentType;
  readonly draft: Draft;
}

/** What a share link carries: always the design, content and a small logo only on request. */
export interface SharedDesign {
  readonly design: Design;
  readonly content?: SharedContent;
  readonly logo?: LogoImage;
}

const LINK_VERSION = 1;
export const MAX_LINK_LOGO_BYTES = 4096;

const PNG_URI = /^data:image\/png;base64,([A-Za-z0-9+/]+={0,2})$/;
const MIN_ASPECT = 0.05;
const MAX_ASPECT = 20;

export function base64Bytes(base64: string): number {
  return Math.floor((base64.length * 3) / 4) - (base64.match(/=+$/)?.[0].length ?? 0);
}

export function parseLogoImage(value: unknown, maxBytes: number): LogoImage | undefined {
  const { uri, aspect } = storedFields<"uri" | "aspect">(value);
  if (typeof uri !== "string") return undefined;
  const data = PNG_URI.exec(uri)?.[1];
  if (data === undefined || base64Bytes(data) > maxBytes) return undefined;
  if (typeof aspect !== "number" || !(aspect >= MIN_ASPECT && aspect <= MAX_ASPECT)) {
    return undefined;
  }
  return { uri, aspect };
}

/** Password fields are cleared whatever the caller passes, here and when a link is read. */
function withoutSecrets(type: ContentType, draft: unknown): Draft {
  const state = restoreContent({ type, drafts: { [type]: draft } });
  return storableContent(state).drafts[type];
}

function parseContent(value: unknown): SharedContent | undefined {
  const { type, draft } = storedFields<"type" | "draft">(value);
  const known = CONTENT_TYPES.find((candidate) => candidate === type);
  return known ? { type: known, draft: withoutSecrets(known, draft) } : undefined;
}

/**
 * Only content Create would encode may travel: never a payment code or a form with problems,
 * except an empty secret, which never travels and the recipient fills in.
 */
export function shareableContent(content: SharedContent | undefined): SharedContent | undefined {
  if (!content) return undefined;
  const spec = CONTENT[content.type];
  if (isBlank(spec, content.draft)) return undefined;
  const secrets = new Set(
    spec.fields.filter((field) => field.kind === "password").map((field) => field.key),
  );
  const built = buildContent(spec, content.draft);
  const encodable = built.issues.every((issue) => secrets.has(issue.field));
  return encodable && !built.refused ? content : undefined;
}

export function serializeShared({ design, content, logo }: SharedDesign): string {
  const shareable = shareableContent(content);
  return JSON.stringify({
    v: LINK_VERSION,
    design,
    ...(shareable && {
      content: { type: shareable.type, draft: withoutSecrets(shareable.type, shareable.draft) },
    }),
    ...(logo && { logo: { uri: logo.uri, aspect: logo.aspect } }),
  });
}

/** Link data is untrusted: the design must parse, and content or a logo that does not is dropped. */
export function parseShared(value: unknown): SharedDesign | undefined {
  const fields = storedFields<"v" | "design" | "content" | "logo">(value);
  if (fields.v !== LINK_VERSION) return undefined;
  const parsed = parseDesign(fields.design);
  if (!parsed.ok) return undefined;
  const content = fields.content === undefined ? undefined : parseContent(fields.content);
  const logo =
    fields.logo === undefined ? undefined : parseLogoImage(fields.logo, MAX_LINK_LOGO_BYTES);
  return { design: parsed.design, ...(content && { content }), ...(logo && { logo }) };
}
