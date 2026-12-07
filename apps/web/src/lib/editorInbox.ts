import { createStore } from "./store";

/** A payload another page hands to the editor, which takes it when it opens. */
export const editorInbox = createStore<string | undefined>(undefined);
