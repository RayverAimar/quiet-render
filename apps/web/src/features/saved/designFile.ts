import { type Design, parseDesign } from "@quiet-render/render";
import type { LogoImage } from "../../engine/protocol";
import { storedFields } from "../../lib/store";
import { parseLogoImage } from "../share/shared";

const FILE_KIND = "quiet-render/design";
const FILE_VERSION = 1;
export const MAX_NAME_LENGTH = 60;
export const MAX_FILE_BYTES = 3 * 1024 * 1024;
// Same ceiling as the last design in Create, so an imported logo opens there too.
const MAX_LOGO_BYTES = 1_100_000;

/** A design as a file: what export writes and import reads back. */
export interface DesignFile {
  readonly name: string | undefined;
  readonly design: Design;
  /** Untrusted bytes until import redraws them. */
  readonly logo?: LogoImage;
}

export function cleanName(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const name = value.normalize("NFC").replace(/\s+/g, " ").trim().slice(0, MAX_NAME_LENGTH).trim();
  return name || undefined;
}

export function serializeDesignFile({ name, design, logo }: DesignFile): string {
  return `${JSON.stringify(
    {
      kind: FILE_KIND,
      v: FILE_VERSION,
      name,
      design,
      ...(logo && { logo: { uri: logo.uri, aspect: logo.aspect } }),
    },
    null,
    2,
  )}\n`;
}

/** Reads an exported file, or a bare design. Anything that does not parse is refused. */
export function parseDesignFile(text: string): DesignFile | undefined {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return undefined;
  }
  const fields = storedFields<"kind" | "v" | "name" | "design" | "logo">(json);
  const wrapped = fields.kind === FILE_KIND;
  if (wrapped && fields.v !== FILE_VERSION) return undefined;
  const parsed = parseDesign(wrapped ? fields.design : json);
  if (!parsed.ok) return undefined;
  const logo =
    wrapped && parsed.design.logo ? parseLogoImage(fields.logo, MAX_LOGO_BYTES) : undefined;
  return {
    name: wrapped ? cleanName(fields.name) : undefined,
    design: logo || !parsed.design.logo ? parsed.design : { ...parsed.design, logo: null },
    ...(logo && { logo }),
  };
}
