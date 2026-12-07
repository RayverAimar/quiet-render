import { defineRoute } from "../../app/router";
import { route } from "./messages/route";

export default defineRoute({
  path: "/",
  title: route.keys.title,
  nav: { label: route.keys.nav, icon: "qr", order: 1 },
  load: () => import("./CreatePage"),
});
