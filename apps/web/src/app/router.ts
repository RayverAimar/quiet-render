import { type ComponentType, useMemo, useSyncExternalStore } from "react";
import type { MessageKey } from "../i18n/define";
import type { IconName } from "../ui/Icon";

export type RoutePath = `/${string}`;

export interface RouteDefinition {
  readonly path: RoutePath;
  /** The page's name: its `h1` and the document title. */
  readonly title: MessageKey;
  /** Present for routes listed in the navigation, lowest `order` first. */
  readonly nav?: { readonly label: MessageKey; readonly icon: IconName; readonly order: number };
  readonly load: () => Promise<{ readonly default: ComponentType }>;
}

/** The default export of every `src/features/<name>/route.ts`. */
export function defineRoute(route: RouteDefinition): RouteDefinition {
  return route;
}

export interface AppLocation {
  readonly path: string;
  /** The encoded design of a `#d=<design>` share link; it opens on the Create page. */
  readonly share: string | undefined;
}

const SHARE_PREFIX = "#d=";

export function parseHash(hash: string): AppLocation {
  if (hash.startsWith(SHARE_PREFIX)) {
    return { path: "/", share: hash.slice(SHARE_PREFIX.length) || undefined };
  }
  const raw = hash.replace(/^#/, "").split("?")[0] ?? "";
  if (!raw.startsWith("/")) return { path: "/", share: undefined };
  return { path: raw.replace(/\/+$/, "") || "/", share: undefined };
}

export function hrefFor(path: RoutePath): string {
  return `#${path}`;
}

function subscribe(listener: () => void): () => void {
  addEventListener("hashchange", listener);
  return () => removeEventListener("hashchange", listener);
}

export function useLocation(): AppLocation {
  const hash = useSyncExternalStore(subscribe, () => location.hash);
  return useMemo(() => parseHash(hash), [hash]);
}
