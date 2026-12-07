import { openedInbox } from "./arrival";
import type { CurrentDesign } from "./createState";
import messages from "./messages";
import type { SharedContent, SharedDesign } from "./shared";

const NOTICES = {
  link: messages.keys.opened,
  linkWithoutLogo: messages.keys.openedNoLogo,
  saved: messages.keys.openedSaved,
} as const;

export interface OpenOptions {
  readonly notice: keyof typeof NOTICES;
  /** Opened too, which keeps it on this device: only after the person agreed. */
  readonly content?: SharedContent | undefined;
}

/** The encoded design in `#/open?d=…`. */
export function openFragment(hash: string): string | undefined {
  const query = hash.split("?")[1];
  return query === undefined ? undefined : (new URLSearchParams(query).get("d") ?? undefined);
}

/** Hands `source` to Create, which applies it as one undoable edit, and goes there. */
export function openInCreate(source: CurrentDesign, { notice, content }: OpenOptions): void {
  openedInbox.set({ notice: NOTICES[notice], source, ...(content && { content }) });
  location.replace("#/");
}

export function openShared(shared: SharedDesign, withContent: boolean): void {
  const { design, logo, content } = shared;
  openInCreate(logo ? { design, logo: { ...logo, palette: [] } } : { design }, {
    notice: design.logo && !logo ? "linkWithoutLogo" : "link",
    content: withContent ? content : undefined,
  });
}
