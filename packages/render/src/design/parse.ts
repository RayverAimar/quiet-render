import * as v from "valibot";
import { type MigrateResult, migrateDesign } from "./migrate";
import { DESIGN_VERSION, type Design, DesignSchema } from "./schema";

export interface DesignIssue {
  /** Dot path of the offending field, empty for the whole design. */
  readonly path: string;
  readonly message: string;
}

export type ParseDesignResult =
  | { readonly ok: true; readonly design: Design }
  | { readonly ok: false; readonly issues: readonly DesignIssue[] };

const VERSION_MESSAGES: Record<Extract<MigrateResult, { ok: false }>["reason"], string> = {
  "not-an-object": "A design must be a JSON object",
  "unknown-version": "Unknown design version",
  "future-version": "This design was made by a newer version of the app",
};

/** Migrates a stored or shared design to the current version, then validates it. */
export function parseDesign(input: unknown): ParseDesignResult {
  const migrated = migrateDesign(input);
  if (!migrated.ok) {
    return { ok: false, issues: [{ path: "v", message: VERSION_MESSAGES[migrated.reason] }] };
  }
  const result = v.safeParse(DesignSchema, migrated.design);
  if (result.success) return { ok: true, design: result.output };
  return {
    ok: false,
    issues: result.issues.map((issue) => ({
      path: v.getDotPath(issue) ?? "",
      message: issue.message,
    })),
  };
}

export const defaultDesign: Design = v.parse(DesignSchema, { v: DESIGN_VERSION });
