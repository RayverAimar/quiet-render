export const SHARE_PREFIX = "#d=";
export const OPEN_PATH = "/open";

function toOpenPage(): void {
  if (!location.hash.startsWith(SHARE_PREFIX)) return;
  const fragment = location.hash.slice(SHARE_PREFIX.length);
  history.replaceState(history.state, "", `#${OPEN_PATH}?d=${fragment}`);
}

/** Share links land on the open page before any page renders, and again on every hash change. */
export function installShareLinks(): void {
  toOpenPage();
  addEventListener("hashchange", toOpenPage);
}
