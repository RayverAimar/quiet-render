import { type Design, parseDesign } from "@quiet-render/render";
import type { LogoImage } from "../../engine/protocol";
import { storedFields } from "../../lib/store";
import { parseLogoImage, parseSharedContent, type SharedContent } from "../share/shared";

const FILE_KIND = "quiet-render/design";
const LIBRARY_KIND = "quiet-render/library";
const FILE_VERSION = 1;
export const MAX_NAME_LENGTH = 60;
export const MAX_FILE_BYTES = 12 * 1024 * 1024;
// Same ceiling as the last design in Create, so an imported logo opens there too.
const MAX_LOGO_BYTES = 1_100_000;

/** A design as a file: what export writes and import reads back. */
export interface DesignFile {
  readonly name: string | undefined;
  readonly design: Design;
  /** Untrusted bytes until import redraws them. */
  readonly logo?: LogoImage;
  readonly content?: SharedContent | undefined;
}

export type FileFailure = "unreadable" | "not_design" | "newer" | "too_large";

export type ParsedFile =
  | { readonly ok: true; readonly designs: readonly DesignFile[]; readonly skipped: number }
  | { readonly ok: false; readonly reason: FileFailure };

export function cleanName(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const name = value.normalize("NFC").replace(/\s+/g, " ").trim().slice(0, MAX_NAME_LENGTH).trim();
  return name || undefined;
}

function entry({ name, design, logo, content }: DesignFile) {
  return {
    name,
    design,
    ...(logo && { logo: { uri: logo.uri, aspect: logo.aspect } }),
    ...(content && { content }),
  };
}

function stringify(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}

export function serializeDesignFile(file: DesignFile): string {
  return stringify({ kind: FILE_KIND, v: FILE_VERSION, ...entry(file) });
}

export function serializeLibraryFile(files: readonly DesignFile[]): string {
  return stringify({ kind: LIBRARY_KIND, v: FILE_VERSION, designs: files.map(entry) });
}

function parseEntry(
  design: unknown,
  extra: { name?: unknown; logo?: unknown; content?: unknown } | undefined,
): DesignFile | undefined {
  const parsed = parseDesign(design);
  if (!parsed.ok) return undefined;
  if (!extra) return { name: undefined, design: parsed.design };
  const logo = parsed.design.logo ? parseLogoImage(extra.logo, MAX_LOGO_BYTES) : undefined;
  const content = extra.content === undefined ? undefined : parseSharedContent(extra.content);
  return {
    name: cleanName(extra.name),
    design: logo || !parsed.design.logo ? parsed.design : { ...parsed.design, logo: null },
    ...(logo && { logo }),
    ...(content && { content }),
  };
}

function parseLibrary(designs: unknown): ParsedFile {
  if (!Array.isArray(designs)) return { ok: false, reason: "not_design" };
  const found = designs.flatMap((item: unknown) => {
    const fields = storedFields<"name" | "design" | "logo" | "content">(item);
    const file = parseEntry(fields.design, fields);
    return file ? [file] : [];
  });
  if (found.length === 0) return { ok: false, reason: "not_design" };
  return { ok: true, designs: found, skipped: designs.length - found.length };
}

/** Reads an exported file, a whole-library file, or a bare design; says why anything else is refused. */
export function parseDesignFile(text: string): ParsedFile {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, reason: "unreadable" };
  }
  const fields = storedFields<"kind" | "v" | "name" | "design" | "logo" | "content" | "designs">(
    json,
  );
  if (fields.kind === FILE_KIND || fields.kind === LIBRARY_KIND) {
    if (fields.v !== FILE_VERSION) {
      return {
        ok: false,
        reason: typeof fields.v === "number" && fields.v > FILE_VERSION ? "newer" : "not_design",
      };
    }
    if (fields.kind === LIBRARY_KIND) return parseLibrary(fields.designs);
    const file = parseEntry(fields.design, fields);
    return file ? { ok: true, designs: [file], skipped: 0 } : { ok: false, reason: "not_design" };
  }
  const bare = parseEntry(json, undefined);
  return bare ? { ok: true, designs: [bare], skipped: 0 } : { ok: false, reason: "not_design" };
}
