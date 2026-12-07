import type { Design } from "@quiet-render/render";
import { readStoredJson } from "../../lib/store";
import { rememberStore } from "../create/content/remember";
import { CONTENT_KEY, restoreContent, storableContent } from "../create/content/state";
import type { LogoAsset } from "../create/editor/logoAssets";
import { readStoredEditor } from "../create/editor/persistence";
import type { SharedContent } from "./shared";

export interface CurrentDesign {
  readonly design: Design;
  readonly logo?: LogoAsset;
}

export function readCurrentDesign(): CurrentDesign {
  const { state, logo } = readStoredEditor();
  return logo ? { design: state.design, logo: logo.asset } : { design: state.design };
}

/** The content open in Create, only when the person chose to keep it on this device. */
export function readRememberedContent(): SharedContent | undefined {
  if (rememberStore.get() !== "yes") return undefined;
  const stored = readStoredJson(CONTENT_KEY);
  if (stored === undefined) return undefined;
  const state = storableContent(restoreContent(stored));
  return { type: state.type, draft: state.drafts[state.type] };
}
