import { DESIGN_VERSION } from "./schema";

export type DesignJson = Readonly<Record<string, unknown>>;

/** `migrations[n - 1]` turns a version `n` design into version `n + 1`. */
export type Migration = (design: DesignJson) => DesignJson;

export const MIGRATIONS: readonly Migration[] = [];

export type MigrateResult =
  | { readonly ok: true; readonly design: DesignJson }
  | { readonly ok: false; readonly reason: "not-an-object" | "unknown-version" | "future-version" };

export function migrateDesign(
  input: unknown,
  migrations: readonly Migration[] = MIGRATIONS,
  latest: number = DESIGN_VERSION,
): MigrateResult {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return { ok: false, reason: "not-an-object" };
  }
  let design = input as DesignJson;
  const { v: version } = design;
  if (typeof version !== "number" || !Number.isInteger(version) || version < 1) {
    return { ok: false, reason: "unknown-version" };
  }
  if (version > latest) return { ok: false, reason: "future-version" };
  for (let from = version; from < latest; from++) {
    const migration = migrations[from - 1];
    if (!migration) return { ok: false, reason: "unknown-version" };
    design = { ...migration(design), v: from + 1 };
  }
  return { ok: true, design };
}
