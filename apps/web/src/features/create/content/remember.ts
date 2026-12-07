import { createPersistentStore } from "../../../lib/store";
import { REMEMBER_KEY } from "./state";

type Remember = "yes" | "no";

/** Whether the content is kept on this device between visits; off unless the person opts in. */
export const rememberStore = createPersistentStore<Remember>(
  REMEMBER_KEY,
  (raw) => (raw === "yes" || raw === "no" ? raw : undefined),
  () => "no",
);
