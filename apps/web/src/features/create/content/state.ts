import { mapRecord } from "../../../lib/record";
import { storedFields } from "../../../lib/store";
import { CONTENT } from "./registry";
import { CONTENT_TYPES, type ContentSpec, type ContentType, type Draft } from "./spec";

export const CONTENT_KEY = "quiet-render:last-content";
export const REMEMBER_KEY = "quiet-render:remember-content";

export interface ContentState {
  readonly type: ContentType;
  readonly drafts: Readonly<Record<ContentType, Draft>>;
}

function emptyDrafts(): Record<ContentType, Draft> {
  return mapRecord(CONTENT_TYPES, (type) => CONTENT[type].empty);
}

export const INITIAL_CONTENT: ContentState = { type: "url", drafts: emptyDrafts() };

export function setField(state: ContentState, key: string, value: string | boolean): ContentState {
  const field = CONTENT[state.type].fields.find((candidate) => candidate.key === key);
  const filled = typeof value === "string" ? field?.fills?.(value) : undefined;
  const draft = { ...state.drafts[state.type], [key]: value, ...filled };
  return { ...state, drafts: { ...state.drafts, [state.type]: draft } };
}

/** `draft` becomes the open content of its type; the other types keep theirs. */
export function withDraft(state: ContentState, type: ContentType, draft: Draft): ContentState {
  return { type, drafts: { ...state.drafts, [type]: draft } };
}

function restoreDraft(spec: ContentSpec, stored: unknown): Draft {
  const fields = storedFields<string>(stored);
  const draft: Record<string, string | boolean> = { ...spec.empty };
  for (const [key, fallback] of Object.entries(spec.empty)) {
    const value = fields[key];
    if (typeof value === typeof fallback) draft[key] = value as string | boolean;
  }
  return draft;
}

/** Stored content is untrusted: unknown types and keys are dropped, missing ones take defaults. */
export function restoreContent(stored: unknown): ContentState {
  const fields = storedFields<"type" | "drafts">(stored);
  const type = CONTENT_TYPES.find((candidate) => candidate === fields.type) ?? "url";
  const drafts = storedFields<ContentType>(fields.drafts);
  return {
    type,
    drafts: mapRecord(CONTENT_TYPES, (key) => restoreDraft(CONTENT[key], drafts[key])),
  };
}

/** What may be written to storage: passwords stay in memory only. */
export function storableContent(state: ContentState): ContentState {
  const drafts = mapRecord(CONTENT_TYPES, (type) => {
    const secrets = CONTENT[type].fields.filter((field) => field.kind === "password");
    const cleared = Object.fromEntries(secrets.map((field) => [field.key, ""]));
    return { ...state.drafts[type], ...cleared };
  });
  return { ...state, drafts };
}
