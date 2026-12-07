import { defineRoute } from "../../app/router";
import { installShareLinks, OPEN_PATH } from "./landing";
import { route } from "./messages/route";

// The route registry imports this before the first render: the moment a `#d=` link must be caught.
installShareLinks();

export default defineRoute({
  path: OPEN_PATH,
  title: route.keys.openTitle,
  load: () => import("./OpenPage"),
});
