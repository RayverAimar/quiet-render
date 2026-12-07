import { defineRoute } from "../../app/router";
import { route } from "./messages/route";

export default defineRoute({
  path: "/saved",
  title: route.keys.title,
  nav: { label: route.keys.nav, icon: "bookmark", order: 2 },
  load: () => import("./SavedPage"),
});
