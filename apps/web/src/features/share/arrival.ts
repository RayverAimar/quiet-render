import type { CurrentDesign } from "../../design/persistence";
import type { MessageKey } from "../../i18n/define";
import { createStore } from "../../lib/store";
import type { SharedContent } from "./shared";

/** A design opened from the library or a link, waiting for Create to take it. */
export interface Opened {
  readonly notice: MessageKey;
  readonly source: CurrentDesign;
  /** Present only when the person agreed to open the content too. */
  readonly content?: SharedContent;
}

export const openedInbox = createStore<Opened | undefined>(undefined);
