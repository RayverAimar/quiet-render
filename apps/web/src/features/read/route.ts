import { defineRoute } from "../../app/router";
import { route } from "./messages/route";

export default defineRoute({
  path: "/read",
  title: route.keys.title,
  nav: { label: route.keys.nav, icon: "scan", order: 4 },
  load: () => import("./ReadPage"),
});
