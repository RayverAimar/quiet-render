import { defineRoute } from "../../app/router";
import { route } from "./messages/route";

export default defineRoute({
  path: "/about",
  title: route.keys.title,
  nav: { label: route.keys.nav, icon: "info", order: 5 },
  load: () => import("./AboutPage"),
});
