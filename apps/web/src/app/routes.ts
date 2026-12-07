import { type ComponentType, type LazyExoticComponent, lazy } from "react";
import type { RouteDefinition } from "./router";

const modules = import.meta.glob<{ readonly default: RouteDefinition | undefined }>(
  "../features/*/route.ts",
  {
    eager: true,
  },
);

/** Every feature's route. A feature joins the app by adding `src/features/<name>/route.ts`. */
const routes: readonly RouteDefinition[] = Object.values(modules).flatMap((module) =>
  module.default ? [module.default] : [],
);

export const navRoutes = routes
  .filter((route) => route.nav)
  .sort((a, b) => (a.nav?.order ?? 0) - (b.nav?.order ?? 0));

const views = new Map<string, LazyExoticComponent<ComponentType>>(
  routes.map((route) => [route.path, lazy(route.load)]),
);

export function findRoute(
  path: string,
): { readonly route: RouteDefinition; readonly View: ComponentType } | undefined {
  const route = routes.find((candidate) => candidate.path === path);
  const View = views.get(path);
  return route && View ? { route, View } : undefined;
}
