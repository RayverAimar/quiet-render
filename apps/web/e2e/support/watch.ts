import type { Page } from "@playwright/test";

export interface Seen {
  readonly errors: string[];
  /** Requests that left the app's origin; `data:` and `blob:` URLs never leave the device. */
  readonly foreign: string[];
}

/** Console errors (CSP violations included) and every request of the page and its workers. */
export function watch(page: Page, baseURL: string | undefined): Seen {
  const origin = new URL(baseURL ?? "").origin;
  const errors: string[] = [];
  const foreign: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  page.context().on("request", (request) => {
    const url = new URL(request.url());
    if (url.origin !== origin && !["data:", "blob:"].includes(url.protocol)) {
      foreign.push(request.url());
    }
  });
  return { errors, foreign };
}
