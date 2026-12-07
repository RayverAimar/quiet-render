import { defineRoute } from "../../app/router";
import { route } from "./messages/route";

export default defineRoute({
  path: "/batch",
  title: route.keys.title,
  nav: { label: route.keys.nav, icon: "stack", order: 3 },
  load: () => import("./BatchPage"),
});
