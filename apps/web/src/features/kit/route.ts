import { defineRoute } from "../../app/router";
import messages from "./messages";

// A developer reference at #/kit, served by the dev server only.
export default import.meta.env.DEV
  ? defineRoute({
      path: "/kit",
      title: messages.keys.title,
      load: () => import("./KitPage"),
    })
  : undefined;
